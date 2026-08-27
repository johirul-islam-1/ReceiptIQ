"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Receipt,
  RefreshCw,
  WalletCards,
} from "lucide-react";
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PIE_COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
  "#ec4899",
  "#64748b",
];

function formatMoney(value, currency) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(Number(value || 0));
  } catch {
    return `${Number(value || 0).toFixed(2)} ${currency || ""}`.trim();
  }
}

function shortDate(value) {
  if (!value) return "";

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

function StatCard({ icon: Icon, label, value, helper }) {
  return (
    <article className="stat-card">
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        <span className="stat-card__icon">
          <Icon size={18} />
        </span>
      </div>
      <strong className="stat-card__value">{value}</strong>
      {helper ? <span className="stat-card__helper">{helper}</span> : null}
    </article>
  );
}

export default function Dashboard({ refreshKey = 0 }) {
  const [data, setData] = useState(null);
  const [currency, setCurrency] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadAnalytics() {
      setLoading(true);
      setError("");

      try {
        const query = currency ? `?currency=${encodeURIComponent(currency)}` : "";
        const response = await fetch(`/api/analytics${query}`, {
          cache: "no-store",
        });
        const json = await response.json();

        if (!response.ok) {
          throw new Error(json.message || "Could not load analytics.");
        }

        if (cancelled) return;

        setData(json.data);

        if (!currency && json.data?.currency) {
          setCurrency(json.data.currency);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Could not load analytics.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAnalytics();

    return () => {
      cancelled = true;
    };
  }, [currency, refreshKey, reloadToken]);

  const categories = data?.categories || [];
  const dailySpend = data?.dailySpend || [];
  const recentExpenses = data?.recentExpenses || [];

  const currencies = useMemo(() => {
    const available = data?.availableCurrencies || [];

    if (currency && !available.includes(currency)) {
      return [currency, ...available];
    }

    if (available.length === 0) {
      return [currency || "USD"];
    }

    return available;
  }, [data?.availableCurrencies, currency]);

  if (loading && !data) {
    return (
      <section className="panel dashboard-message">
        <RefreshCw className="spin" size={20} />
        <span>Loading spending dashboard...</span>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="panel dashboard-error">
        <AlertTriangle size={22} />
        <div>
          <h2>Dashboard unavailable</h2>
          <p>{error}</p>
          <button
            className="button button--danger"
            type="button"
            onClick={() => setReloadToken((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const selectedCurrency = data?.currency || currency || "USD";

  return (
    <section className="dashboard-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Expense overview</span>
          <h2>This month</h2>
          <p>Your spending updates every time a reviewed receipt is saved.</p>
        </div>

        <div className="dashboard-controls">
          <label className="select-field">
            <span>Currency</span>
            <select
              value={selectedCurrency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {currencies.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>

          <button
            className="icon-button"
            type="button"
            aria-label="Refresh dashboard"
            onClick={() => setReloadToken((value) => value + 1)}
          >
            <RefreshCw className={loading ? "spin" : ""} size={18} />
          </button>
        </div>
      </div>

      {error ? <div className="inline-warning">Latest refresh failed: {error}</div> : null}

      <div className="stats-grid">
        <StatCard
          icon={WalletCards}
          label="Spent this month"
          value={formatMoney(data?.totalSpend, selectedCurrency)}
          helper={selectedCurrency}
        />
        <StatCard
          icon={Receipt}
          label="Receipts"
          value={data?.receiptCount || 0}
          helper="This month"
        />
        <StatCard
          icon={BarChart3}
          label="Average expense"
          value={formatMoney(data?.averageExpense, selectedCurrency)}
          helper="This month"
        />
      </div>

      <div className="charts-grid">
        <article className="panel chart-card">
          <div className="chart-card__heading">
            <h3>Spending trend</h3>
            <p>Daily spending in the selected currency.</p>
          </div>

          {dailySpend.length === 0 ? (
            <div className="chart-empty">Save your first receipt to see a trend.</div>
          ) : (
            <div className="chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailySpend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={shortDate}
                    tick={{ fontSize: 12 }}
                    stroke="#94a3b8"
                  />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" width={58} />
                  <Tooltip
                    formatter={(value) => formatMoney(value, selectedCurrency)}
                    labelFormatter={shortDate}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    dot={{ r: 3, fill: "#4f46e5" }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="panel chart-card">
          <div className="chart-card__heading">
            <h3>Category breakdown</h3>
            <p>Where your money went this month.</p>
          </div>

          {categories.length === 0 ? (
            <div className="chart-empty">Category analytics will appear here.</div>
          ) : (
            <div className="category-layout">
              <div className="chart-area chart-area--pie">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="total"
                      nameKey="category"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {categories.map((entry, index) => (
                        <Cell
                          key={entry.category}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatMoney(value, selectedCurrency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="category-list">
                {categories.map((entry, index) => (
                  <div className="category-row" key={entry.category}>
                    <span
                      className="category-dot"
                      style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                    />
                    <div>
                      <strong>{entry.category}</strong>
                      <span>{formatMoney(entry.total, selectedCurrency)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>
      </div>

      <article className="panel recent-card">
        <div className="recent-card__heading">
          <div>
            <h3>Recent expenses</h3>
            <p>Latest saved receipts in {selectedCurrency}.</p>
          </div>
        </div>

        {recentExpenses.length === 0 ? (
          <div className="empty-state">
            <Receipt size={38} />
            <strong>No expenses yet</strong>
            <span>Use the A test button above or wait for B's scanner integration.</span>
          </div>
        ) : (
          <div className="expense-list">
            {recentExpenses.map((expense) => (
              <div className="expense-row" key={expense.id}>
                <div className="expense-row__merchant">
                  <strong>{expense.merchant}</strong>
                  <span className="mobile-meta">
                    {expense.category} · {shortDate(expense.date)}
                  </span>
                </div>
                <span className="expense-row__category">{expense.category}</span>
                <span className="expense-row__date">{shortDate(expense.date)}</span>
                <div className="expense-row__amount">
                  <strong>{formatMoney(expense.total, expense.currency)}</strong>
                  {expense.needsReview ? <span>Needs review</span> : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
