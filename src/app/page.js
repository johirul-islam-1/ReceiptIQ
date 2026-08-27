"use client";

import { useState } from "react";

import ReceiptFlow from "@/components/ReceiptFlow";
import Dashboard from "@/components/Dashboard";

export default function HomePage() {
  const [refreshKey, setRefreshKey] =
    useState(0);

  function handleExpenseSaved() {
    setRefreshKey(
      (current) => current + 1
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">
              ReceiptIQ
            </p>

            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
              AI Expense Manager
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Scan receipts, verify
              extracted information,
              and understand where your
              money goes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700">
              AI receipt analysis
            </span>

            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
              Neon persistence
            </span>
          </div>
        </header>

        <div className="space-y-8">
          <ReceiptFlow
            onExpenseSaved={
              handleExpenseSaved
            }
          />

          <Dashboard
            refreshKey={
              refreshKey
            }
          />
        </div>

        <footer className="mt-12 border-t border-slate-200 py-6 text-center text-xs text-slate-400">
          ReceiptIQ · Built with
          Llama · Human-reviewed
          expense intelligence
        </footer>
      </div>
    </main>
  );
}