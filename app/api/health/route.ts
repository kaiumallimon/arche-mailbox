import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSchema();
    await query("SELECT 1");
    return NextResponse.json({ ok: true, status: "healthy" });
  } catch {
    return NextResponse.json(
      { ok: false, status: "degraded", error: "Database unavailable" },
      { status: 503 }
    );
  }
}
