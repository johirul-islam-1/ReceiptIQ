import { neon } from "@neondatabase/serverless";

let sqlClient = null;

function getSql() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is missing. Add it to .env.local locally and to Render environment variables in production."
    );
  }

  if (!sqlClient) {
    sqlClient = neon(process.env.DATABASE_URL);
  }

  return sqlClient;
}

function toNumberOrNull(value) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function normalizeDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function normalizeJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function rowToExpense(row) {
  if (!row) return null;

  return {
    id: row.id,
    merchant: row.merchant,
    date: normalizeDate(row.expense_date),
    category: row.category,
    currency: row.currency,
    subtotal: toNumberOrNull(row.subtotal),
    tax: toNumberOrNull(row.tax),
    tip: toNumberOrNull(row.tip),
    discount: toNumberOrNull(row.discount),
    total: Number(row.total),
    items: normalizeJson(row.items, []),
    fingerprint: row.fingerprint,
    needsReview: Boolean(row.needs_review),
    warnings: normalizeJson(row.warnings, []),
    createdAt: row.created_at,
  };
}

export async function checkDatabase() {
  const sql = getSql();
  const rows = await sql`SELECT 1 AS ok`;
  return Number(rows[0]?.ok) === 1;
}

export async function findExpenseByFingerprint(fingerprint) {
  const sql = getSql();

  const rows = await sql`
    SELECT
      id,
      merchant,
      expense_date,
      category,
      currency,
      subtotal,
      tax,
      tip,
      discount,
      total,
      items,
      fingerprint,
      needs_review,
      warnings,
      created_at
    FROM expenses
    WHERE fingerprint = ${fingerprint}
    LIMIT 1
  `;

  return rowToExpense(rows[0]);
}

export async function createExpense(expense, fingerprint) {
  const sql = getSql();
  const itemsJson = JSON.stringify(expense.items || []);
  const warningsJson = JSON.stringify(expense.warnings || []);

  const rows = await sql`
    INSERT INTO expenses (
      merchant,
      expense_date,
      category,
      currency,
      subtotal,
      tax,
      tip,
      discount,
      total,
      items,
      fingerprint,
      needs_review,
      warnings
    )
    VALUES (
      ${expense.merchant},
      ${expense.date},
      ${expense.category},
      ${expense.currency},
      ${expense.subtotal},
      ${expense.tax},
      ${expense.tip},
      ${expense.discount},
      ${expense.total},
      ${itemsJson}::jsonb,
      ${fingerprint},
      ${expense.needsReview},
      ${warningsJson}::jsonb
    )
    RETURNING
      id,
      merchant,
      expense_date,
      category,
      currency,
      subtotal,
      tax,
      tip,
      discount,
      total,
      items,
      fingerprint,
      needs_review,
      warnings,
      created_at
  `;

  return rowToExpense(rows[0]);
}

export async function getExpenses({
  currency = null,
  category = null,
  search = null,
  limit = 50,
} = {}) {
  const sql = getSql();

  const normalizedCurrency =
    currency && /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : null;
  const normalizedCategory = category?.trim() || null;
  const normalizedSearch = search?.trim() ? `%${search.trim()}%` : null;
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);

  const rows = await sql`
    SELECT
      id,
      merchant,
      expense_date,
      category,
      currency,
      subtotal,
      tax,
      tip,
      discount,
      total,
      items,
      fingerprint,
      needs_review,
      warnings,
      created_at
    FROM expenses
    WHERE
      (${normalizedCurrency}::text IS NULL OR currency = ${normalizedCurrency})
      AND (${normalizedCategory}::text IS NULL OR category = ${normalizedCategory})
      AND (${normalizedSearch}::text IS NULL OR merchant ILIKE ${normalizedSearch})
    ORDER BY expense_date DESC, created_at DESC
    LIMIT ${safeLimit}
  `;

  return rows.map(rowToExpense);
}

export async function getDashboardAnalytics(requestedCurrency = null) {
  const sql = getSql();

  let currency =
    requestedCurrency && /^[A-Za-z]{3}$/.test(requestedCurrency)
      ? requestedCurrency.toUpperCase()
      : null;

  if (!currency) {
    const currencyRows = await sql`
      SELECT currency
      FROM expenses
      ORDER BY created_at DESC
      LIMIT 1
    `;

    currency = currencyRows[0]?.currency || "USD";
  }

  const [overviewRows, categoryRows, dailyRows, recentRows, availableCurrencyRows] =
    await Promise.all([
      sql`
        SELECT
          COALESCE(SUM(total), 0)::float8 AS total_spend,
          COUNT(*)::int AS receipt_count,
          COALESCE(AVG(total), 0)::float8 AS average_expense
        FROM expenses
        WHERE
          currency = ${currency}
          AND expense_date >= DATE_TRUNC('month', CURRENT_DATE)::date
          AND expense_date < (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')::date
      `,
      sql`
        SELECT category, SUM(total)::float8 AS total
        FROM expenses
        WHERE
          currency = ${currency}
          AND expense_date >= DATE_TRUNC('month', CURRENT_DATE)::date
          AND expense_date < (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')::date
        GROUP BY category
        ORDER BY total DESC
      `,
      sql`
        SELECT
          TO_CHAR(expense_date, 'YYYY-MM-DD') AS date,
          SUM(total)::float8 AS total
        FROM expenses
        WHERE
          currency = ${currency}
          AND expense_date >= DATE_TRUNC('month', CURRENT_DATE)::date
          AND expense_date < (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')::date
        GROUP BY expense_date
        ORDER BY expense_date ASC
      `,
      sql`
        SELECT
          id,
          merchant,
          expense_date,
          category,
          currency,
          total,
          needs_review,
          created_at
        FROM expenses
        WHERE currency = ${currency}
        ORDER BY expense_date DESC, created_at DESC
        LIMIT 8
      `,
      sql`
        SELECT DISTINCT currency
        FROM expenses
        ORDER BY currency ASC
      `,
    ]);

  const overview = overviewRows[0] || {};

  return {
    currency,
    totalSpend: Number(overview.total_spend || 0),
    receiptCount: Number(overview.receipt_count || 0),
    averageExpense: Number(overview.average_expense || 0),
    categories: categoryRows.map((row) => ({
      category: row.category,
      total: Number(row.total),
    })),
    dailySpend: dailyRows.map((row) => ({
      date: row.date,
      total: Number(row.total),
    })),
    recentExpenses: recentRows.map((row) => ({
      id: row.id,
      merchant: row.merchant,
      date: normalizeDate(row.expense_date),
      category: row.category,
      currency: row.currency,
      total: Number(row.total),
      needsReview: Boolean(row.needs_review),
      createdAt: row.created_at,
    })),
    availableCurrencies: availableCurrencyRows.map((row) => row.currency),
  };
}
