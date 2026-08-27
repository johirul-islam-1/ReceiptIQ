import { NextResponse } from "next/server";

import { RECEIPT_CATEGORIES } from "@/lib/contract";
import { analyzeReceiptImage } from "@/lib/cloudflare";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function parseNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string") {
    const normalized = value
      .trim()
      .replace(/,/g, "")
      .replace(/[^0-9+\-.]/g, "");

    if (!normalized) return null;

    const number = Number(normalized);
    return Number.isFinite(number) ? number : null;
  }

  return null;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function isValidDateParts(
  year,
  month,
  day
) {
  const date = new Date(
    Date.UTC(
      year,
      month - 1,
      day
    )
  );

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() ===
      month - 1 &&
    date.getUTCDate() === day
  );
}

function makeISODate(
  year,
  month,
  day
) {
  if (
    !isValidDateParts(
      year,
      month,
      day
    )
  ) {
    return "";
  }

  return (
    `${year}-` +
    `${pad2(month)}-` +
    `${pad2(day)}`
  );
}

function normalizeDate(
  value,
  warnings
) {
  if (
    typeof value !== "string"
  ) {
    return "";
  }

  const trimmed =
    value.trim();

  if (!trimmed) {
    return "";
  }

  // ---------------------------------
  // Already correct:
  // 2019-11-28
  // ---------------------------------

  const isoMatch =
    trimmed.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})$/
    );

  if (isoMatch) {
    const year =
      Number(isoMatch[1]);

    const month =
      Number(isoMatch[2]);

    const day =
      Number(isoMatch[3]);

    return makeISODate(
      year,
      month,
      day
    );
  }

  // ---------------------------------
  // Also support:
  // 2019/11/28
  // 2019.11.28
  // ---------------------------------

  const yearFirstMatch =
    trimmed.match(
      /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/
    );

  if (yearFirstMatch) {
    const year =
      Number(
        yearFirstMatch[1]
      );

    const month =
      Number(
        yearFirstMatch[2]
      );

    const day =
      Number(
        yearFirstMatch[3]
      );

    return makeISODate(
      year,
      month,
      day
    );
  }

  // ---------------------------------
  // Support common receipt formats:
  //
  // 11/28/2019
  // 11-28-2019
  // 28/11/2019
  // ---------------------------------

  const numericMatch =
    trimmed.match(
      /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/
    );

  if (numericMatch) {
    const first =
      Number(
        numericMatch[1]
      );

    const second =
      Number(
        numericMatch[2]
      );

    const year =
      Number(
        numericMatch[3]
      );

    let month;
    let day;

    // Example:
    // 28/11/2019
    //
    // 28 cannot be month,
    // therefore DD/MM/YYYY.

    if (
      first > 12 &&
      second <= 12
    ) {
      day = first;
      month = second;
    }

    // Example:
    // 11/28/2019
    //
    // 28 cannot be month,
    // therefore MM/DD/YYYY.

    else if (
      second > 12 &&
      first <= 12
    ) {
      month = first;
      day = second;
    }

    // Example:
    // 03/04/2019
    //
    // Could mean:
    // March 4
    // OR
    // 3 April
    //
    // We use US-style MM/DD
    // but explicitly warn user.

    else if (
      first <= 12 &&
      second <= 12
    ) {
      month = first;
      day = second;

      warnings.push(
        `Ambiguous date "${trimmed}" was interpreted as MM/DD/YYYY. Please verify it.`
      );
    }

    if (
      month &&
      day
    ) {
      return makeISODate(
        year,
        month,
        day
      );
    }
  }

  return "";
}

function normalizeCurrency(value, warnings) {
  if (typeof value !== "string") return "";
  const normalized = value.trim().toUpperCase();

  if (/^[A-Z]{3}$/.test(normalized)) {
    return normalized;
  }

  const symbolMap = {
    "$": "USD",
    "€": "EUR",
    "£": "GBP",
    "¥": "JPY",
    "৳": "BDT",
  };

  if (symbolMap[normalized]) {
    warnings.push(`Currency symbol ${normalized} was normalized to ${symbolMap[normalized]}. Please verify it.`);
    return symbolMap[normalized];
  }

  return "";
}

function normalizeCategory(value, warnings) {
  if (typeof value === "string") {
    const candidate = RECEIPT_CATEGORIES.find(
      (category) => category.toLowerCase() === value.trim().toLowerCase()
    );

    if (candidate) return candidate;
  }

  warnings.push("Category could not be mapped confidently and was set to Other.");
  return "Other";
}

function normalizeItems(value, warnings) {
  if (!Array.isArray(value)) return [];

  const items = [];

  value.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;

    const name = typeof item.name === "string" ? item.name.trim() : "";
    const total = parseNumber(item.total);

    if (!name || total === null) {
      warnings.push(`Line item ${index + 1} was incomplete and needs review.`);
      return;
    }

    items.push({
      name,
      quantity: parseNumber(item.quantity),
      unitPrice: parseNumber(item.unitPrice),
      total,
    });
  });

  return items;
}

function normalizeReceipt(raw) {
  const warnings =
  Array.isArray(
    raw?.warnings
  )
    ? raw.warnings
        .filter(
          (warning) =>
            typeof warning ===
            "string"
        )
        .map((warning) =>
          warning.trim()
        )
        .filter(Boolean)
        .filter((warning) => {
          const normalized =
            warning
              .toLowerCase()
              .replace(
                /[.!]/g,
                ""
              )
              .trim();

          return ![
            "none",
            "no warning",
            "no warnings",
            "n/a",
            "na",
            "nothing",
          ].includes(
            normalized
          );
        })
    : [];

  const merchant = typeof raw?.merchant === "string" ? raw.merchant.trim() : "";
  const date =
  normalizeDate(
    raw?.date,
    warnings
  );
  const currency = normalizeCurrency(raw?.currency, warnings);
  const items = normalizeItems(raw?.items, warnings);
  const subtotal = parseNumber(raw?.subtotal);
  const tax = parseNumber(raw?.tax);
  const tip = parseNumber(raw?.tip);
  const discount = parseNumber(raw?.discount);
  const total = parseNumber(raw?.total);
  const category = normalizeCategory(raw?.category, warnings);

  if (!merchant) warnings.push("Merchant is missing or unreadable.");
  if (!date) {
    warnings.push(
      "A valid YYYY-MM-DD date is required before saving."
    );
  }
  if (!currency) warnings.push("Currency could not be determined.");
  if (total === null) warnings.push("Grand total could not be determined.");

  const uniqueWarnings = [...new Set(warnings)];
  const needsReview =
    !merchant || !date || !currency || total === null || uniqueWarnings.length > 0;

  return {
    merchant,
    date,
    currency,
    items,
    subtotal,
    tax,
    tip,
    discount,
    total,
    category,
    warnings: uniqueWarnings,
    needsReview,
  };
}

function errorResponse(error) {
  console.error("POST /api/analyze failed:", error);

  if (error?.name === "AbortError") {
    return NextResponse.json(
      {
        success: false,
        error: "AI_TIMEOUT",
        message: "Receipt analysis timed out. Try again or enter the receipt manually.",
      },
      { status: 504 }
    );
  }

  if (Number(error?.status) === 401 || Number(error?.status) === 403) {
    return NextResponse.json(
      {
        success: false,
        error: "AI_AUTH_ERROR",
        message:
          "Cloudflare AI authentication or model access failed. Check the API token and model license setup.",
      },
      { status: 502 }
    );
  }

  if (Number(error?.status) === 429) {
    return NextResponse.json(
      {
        success: false,
        error: "AI_LIMIT_REACHED",
        message:
          "The AI service is temporarily rate-limited or out of free capacity. You can enter the receipt manually.",
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      error: "AI_ANALYSIS_FAILED",
      message: "Automatic receipt analysis failed. Try again or enter the receipt manually.",
    },
    { status: 502 }
  );
}

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        {
          success: false,
          error: "MISSING_IMAGE",
          message: "Choose a receipt image first.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: "UNSUPPORTED_IMAGE",
          message: "Use a JPG, PNG, or WebP receipt image.",
        },
        { status: 415 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: "EMPTY_IMAGE",
          message: "The selected image is empty.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "IMAGE_TOO_LARGE",
          message: "Receipt image must be 6 MB or smaller.",
        },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { rawReceipt, model } = await analyzeReceiptImage({
      buffer,
      mimeType: file.type,
    });

    if (rawReceipt?.isReceipt === false) {
      return NextResponse.json(
        {
          success: false,
          error: "NOT_A_RECEIPT",
          message: "This image does not appear to contain a receipt.",
        },
        { status: 422 }
      );
    }

    const receiptCount = Number(rawReceipt?.receiptCount || 1);

    if (Number.isFinite(receiptCount) && receiptCount > 1) {
      return NextResponse.json(
        {
          success: false,
          error: "MULTIPLE_RECEIPTS",
          message: "Multiple receipts were detected. Please upload one receipt at a time.",
        },
        { status: 422 }
      );
    }

    const receipt = normalizeReceipt(rawReceipt);

    return NextResponse.json({
      success: true,
      receipt,
      meta: {
        provider: "cloudflare-workers-ai",
        model,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
