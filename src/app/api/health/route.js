import { NextResponse } from "next/server";

import { checkDatabase } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const database = await checkDatabase();

    if (!database) {
      return NextResponse.json(
        {
          ok: false,
          database: false,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      database: true,
    });
  } catch (error) {
    console.error("GET /api/health failed:", error);

    return NextResponse.json(
      {
        ok: false,
        database: false,
      },
      { status: 503 }
    );
  }
}
