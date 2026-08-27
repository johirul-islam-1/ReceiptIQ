export const RECEIPT_CATEGORIES = [
  "Food & Dining",
  "Groceries",
  "Transport",
  "Shopping",
  "Utilities",
  "Health",
  "Entertainment",
  "Travel",
  "Office",
  "Other",
];

export const DEMO_RECEIPT = {
  merchant: "Starbucks",
  date: "2026-08-27",
  currency: "USD",
  items: [
    {
      name: "Latte",
      quantity: 1,
      unitPrice: 4.5,
      total: 4.5,
    },
    {
      name: "Sandwich",
      quantity: 1,
      unitPrice: 7.25,
      total: 7.25,
    },
  ],
  subtotal: 11.75,
  tax: 0.94,
  tip: null,
  discount: null,
  total: 12.69,
  category: "Food & Dining",
  warnings: [],
  needsReview: false,
};

const MONEY_TOLERANCE = 0.03;

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function optionalNumber(value) {
  return value === null || value === undefined || isFiniteNumber(value);
}

function normalizeOptionalNumber(value) {
  return value === undefined ? null : value;
}

function validDateString(value) {
  if (typeof value !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function nearlyEqual(a, b, tolerance = MONEY_TOLERANCE) {
  return Math.abs(Number(a) - Number(b)) <= tolerance;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function auditReceipt(receipt) {
  const warnings = [];

  const subtotal = receipt.subtotal;
  const tax = receipt.tax ?? 0;
  const tip = receipt.tip ?? 0;
  const discount = receipt.discount ?? 0;

  if (
  isFiniteNumber(subtotal) &&
  isFiniteNumber(receipt.total)
  ) {
    /*
    * Receipts generally use one of two tax models:
    *
    * TAX EXCLUSIVE
    *
    *   subtotal
    * + tax
    * + tip
    * - discount
    * = total
    *
    *
    * TAX INCLUSIVE
    *
    * Tax/VAT is already included in the displayed
    * subtotal/total, so it must NOT be added again:
    *
    *   subtotal
    * + tip
    * - discount
    * = total
    */

    const taxExclusiveTotal =
      roundMoney(
        subtotal +
          tax +
          tip -
          discount
      );

    const taxInclusiveTotal =
      roundMoney(
        subtotal +
          tip -
          discount
      );

    const matchesTaxExclusive =
      nearlyEqual(
        taxExclusiveTotal,
        receipt.total
      );

    const matchesTaxInclusive =
      isFiniteNumber(receipt.tax) &&
      Number(receipt.tax) !== 0 &&
      nearlyEqual(
        taxInclusiveTotal,
        receipt.total
      );

    if (
      !matchesTaxExclusive &&
      !matchesTaxInclusive
    ) {
      warnings.push(
        `Arithmetic check: totals do not reconcile. ` +
          `Tax-exclusive expected ${taxExclusiveTotal.toFixed(
            2
          )}, ` +
          `tax-inclusive expected ${taxInclusiveTotal.toFixed(
            2
          )}, ` +
          `receipt total is ${Number(
            receipt.total
          ).toFixed(2)}.`
      );
    }
  }

  if (
    Array.isArray(receipt.items) &&
    receipt.items.length > 0 &&
    isFiniteNumber(subtotal)
  ) {
    const itemTotal = roundMoney(
      receipt.items.reduce((sum, item) => sum + Number(item.total || 0), 0)
    );

    if (!nearlyEqual(itemTotal, subtotal)) {
      warnings.push(
        `Line-item check: items add to ${itemTotal.toFixed(2)} but subtotal is ${Number(subtotal).toFixed(2)}.`
      );
    }
  }

  return {
    arithmeticVerified: warnings.length === 0,
    warnings,
    needsReview: warnings.length > 0,
  };
}

export function validateReceiptForSave(input) {
  const errors = [];

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      valid: false,
      errors: ["Receipt body must be a JSON object."],
      receipt: null,
      audit: null,
    };
  }

  const merchant = typeof input.merchant === "string" ? input.merchant.trim() : "";
  const date = typeof input.date === "string" ? input.date.trim() : "";
  const currency =
    typeof input.currency === "string" ? input.currency.trim().toUpperCase() : "";
  const category = typeof input.category === "string" ? input.category.trim() : "";

  if (!merchant) errors.push("Merchant is required.");
  if (!validDateString(date)) errors.push("Date must be a real date in YYYY-MM-DD format.");
  if (!/^[A-Z]{3}$/.test(currency)) {
    errors.push("Currency must be a 3-letter code such as USD or BDT.");
  }
  if (!RECEIPT_CATEGORIES.includes(category)) {
    errors.push("Category is not one of the allowed categories.");
  }
  if (!isFiniteNumber(input.total)) errors.push("Total must be a valid number.");
  if (!optionalNumber(input.subtotal)) errors.push("Subtotal must be a number or null.");
  if (!optionalNumber(input.tax)) errors.push("Tax must be a number or null.");
  if (!optionalNumber(input.tip)) errors.push("Tip must be a number or null.");
  if (!optionalNumber(input.discount)) errors.push("Discount must be a number or null.");

  const sourceItems = Array.isArray(input.items) ? input.items : [];
  const items = [];

  sourceItems.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`Item ${index + 1} must be an object.`);
      return;
    }

    const name = typeof item.name === "string" ? item.name.trim() : "";
    const quantity = item.quantity === undefined ? null : item.quantity;
    const unitPrice = item.unitPrice === undefined ? null : item.unitPrice;

    if (!name) errors.push(`Item ${index + 1} needs a name.`);
    if (!optionalNumber(quantity)) errors.push(`Item ${index + 1} quantity is invalid.`);
    if (!optionalNumber(unitPrice)) errors.push(`Item ${index + 1} unit price is invalid.`);
    if (!isFiniteNumber(item.total)) errors.push(`Item ${index + 1} total is invalid.`);

    items.push({
      name,
      quantity,
      unitPrice,
      total: item.total,
    });
  });

  const incomingWarnings = Array.isArray(input.warnings)
    ? input.warnings
        .filter((warning) => typeof warning === "string")
        .map((warning) => warning.trim())
        .filter(Boolean)
    : [];

  const receipt = {
    merchant,
    date,
    currency,
    items,
    subtotal: normalizeOptionalNumber(input.subtotal),
    tax: normalizeOptionalNumber(input.tax),
    tip: normalizeOptionalNumber(input.tip),
    discount: normalizeOptionalNumber(input.discount),
    total: input.total,
    category,
    warnings: incomingWarnings,
    needsReview: Boolean(input.needsReview),
  };

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      receipt,
      audit: null,
    };
  }

  const audit = auditReceipt(receipt);
  const mergedWarnings = [...new Set([...incomingWarnings, ...audit.warnings])];

  return {
    valid: true,
    errors: [],
    receipt: {
      ...receipt,
      warnings: mergedWarnings,
      needsReview: Boolean(input.needsReview) || audit.needsReview,
    },
    audit: {
      ...audit,
      warnings: mergedWarnings,
      needsReview: Boolean(input.needsReview) || audit.needsReview,
    },
  };
}
