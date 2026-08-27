import crypto from "node:crypto";
import { NextResponse } from "next/server";

import { validateReceiptForSave } from "@/lib/contract";
import {
  createExpense,
  findExpenseByFingerprint,
  getExpenses,
} from "@/lib/db";

export const runtime = "nodejs";

function createFingerprint(expense) {
  const merchant = expense.merchant.trim().toLowerCase().replace(/\s+/g, " ");
  const amount = Number(expense.total).toFixed(2);
  const raw = [merchant, expense.date, expense.currency, amount].join("|");

  return crypto.createHash("sha256").update(raw).digest("hex");
}

export async function POST(request) {
  try {
    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_JSON",
          message: "Request body must be valid JSON.",
        },
        { status: 400 }
      );
    }

    const validation = validateReceiptForSave(body);

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: "The expense failed server-side validation.",
          details: validation.errors,
        },
        { status: 400 }
      );
    }

    const expense = validation.receipt;
    const fingerprint = createFingerprint(expense);
    const duplicate = await findExpenseByFingerprint(fingerprint);

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          error: "DUPLICATE_EXPENSE",
          message: "This expense appears to have already been saved.",
          duplicate: {
            id: duplicate.id,
            merchant: duplicate.merchant,
            date: duplicate.date,
            total: duplicate.total,
            currency: duplicate.currency,
          },
        },
        { status: 409 }
      );
    }

    const savedExpense = await createExpense(expense, fingerprint);

    return NextResponse.json(
      {
        success: true,
        expense: savedExpense,
        audit: validation.audit,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/expenses failed:", error);

    if (error?.code === "23505") {
      return NextResponse.json(
        {
          success: false,
          error: "DUPLICATE_EXPENSE",
          message: "This expense appears to have already been saved.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_SERVER_ERROR",
        message: "The expense could not be saved.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);

    const expenses = await getExpenses({
      currency: searchParams.get("currency"),
      category: searchParams.get("category"),
      search: searchParams.get("search"),
      limit: searchParams.get("limit"),
    });

    return NextResponse.json({
      success: true,
      expenses,
    });
  } catch (error) {
    console.error("GET /api/expenses failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_SERVER_ERROR",
        message: "Expenses could not be loaded.",
      },
      { status: 500 }
    );
  }
}
