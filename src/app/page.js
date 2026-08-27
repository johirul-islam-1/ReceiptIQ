"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Database, LoaderCircle, Sparkles } from "lucide-react";

import Dashboard from "@/components/Dashboard";
import { DEMO_RECEIPT } from "@/lib/contract";

function IntegrationPlaceholder({ onExpenseSaved }) {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  async function saveDemoExpense() {
    setStatus("saving");
    setMessage("");

    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(DEMO_RECEIPT),
      });

      const json = await response.json();

      if (response.status === 409 && json.error === "DUPLICATE_EXPENSE") {
        setStatus("duplicate");
        setMessage("Demo expense already exists. Your duplicate guard is working.");
        return;
      }

      if (!response.ok) {
        throw new Error(json.message || "Demo expense could not be saved.");
      }

      setStatus("success");
      setMessage("Real Neon insert succeeded. Dashboard refreshed.");
      onExpenseSaved();
    } catch (error) {
      setStatus("error");
      setMessage(error.message || "Could not test the A backend.");
    }
  }

  return (
    <section className="hero-card">
      <div className="hero-card__glow" />

      <div className="hero-card__content">
        <div className="hero-icon">
          <Camera size={25} />
        </div>

        <span className="hero-kicker">
          <Sparkles size={16} />
          Developer A walking skeleton
        </span>

        <h2>Persistence and analytics are ready for B.</h2>
        <p>
          This temporary panel proves your real Neon path before Cloudflare is integrated.
          It sends the frozen demo receipt through the real expense API, runs server-side
          validation and duplicate detection, saves it to Neon, then refreshes the dashboard.
        </p>

        <div className="hero-actions">
          <button
            className="button button--light"
            type="button"
            onClick={saveDemoExpense}
            disabled={status === "saving"}
          >
            {status === "saving" ? (
              <>
                <LoaderCircle className="spin" size={18} />
                Saving to Neon...
              </>
            ) : (
              <>
                <Database size={18} />
                Save demo expense
              </>
            )}
          </button>

          <span className="hero-contract">B contract: ReceiptFlow → POST /api/expenses</span>
        </div>

        {message ? (
          <div className={`hero-status hero-status--${status}`}>
            {status === "success" ? <CheckCircle2 size={18} /> : null}
            <span>{message}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function HomePage() {
  const [refreshKey, setRefreshKey] = useState(0);

  function handleExpenseSaved() {
    setRefreshKey((value) => value + 1);
  }

  return (
    <main className="app-shell">
      <div className="page-container">
        <header className="site-header">
          <div>
            <span className="brand-kicker">ReceiptIQ</span>
            <h1>AI Expense Manager</h1>
          </div>

          <div className="status-pill">
            <span />
            Developer A baseline
          </div>
        </header>

        <div className="page-stack">
          <IntegrationPlaceholder onExpenseSaved={handleExpenseSaved} />
          <Dashboard refreshKey={refreshKey} />
        </div>
      </div>
    </main>
  );
}
