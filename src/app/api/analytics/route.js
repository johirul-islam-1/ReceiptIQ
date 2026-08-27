import { NextResponse } from "next/server";

import { getDashboardAnalytics } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedCurrency = searchParams.get("currency");

    if (requestedCurrency && !/^[A-Za-z]{3}$/.test(requestedCurrency)) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_CURRENCY",
          message: "Currency must be a 3-letter code.",
        },
        { status: 400 }
      );
    }

    const analytics = await getDashboardAnalytics(requestedCurrency);

    return NextResponse.json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    console.error("GET /api/analytics failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_SERVER_ERROR",
        message: "Analytics could not be loaded.",
      },
      { status: 500 }
    );
  }
}
