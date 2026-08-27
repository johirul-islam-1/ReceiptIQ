"use client";

import { useState } from "react";

import ReceiptFlow from "@/components/ReceiptFlow";

export default function DeveloperBLabPage() {
  const [savedCount, setSavedCount] = useState(0);

  return (
    <main style={{ minHeight: "100vh", background: "#f8fafc", padding: "28px 16px" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <div style={{ marginBottom: 18 }}>
          <strong style={{ color: "#4f46e5", fontSize: 12, letterSpacing: ".12em" }}>
            DEVELOPER B LAB — DELETE BEFORE HANDOFF
          </strong>
          <p style={{ margin: "6px 0 0", color: "#64748b" }}>
            Successful save callbacks this session: {savedCount}
          </p>
        </div>

        <ReceiptFlow onExpenseSaved={() => setSavedCount((value) => value + 1)} />
      </div>
    </main>
  );
}
