import crypto from "crypto";
import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";
import { getServerEnv } from "@/lib/env";
import { syncAccount } from "@/lib/mail/imap";
import { jsonError, jsonOk } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

function verifyCronSecret(req: NextRequest): boolean {
  const { cronSecret } = getServerEnv();
  if (!cronSecret) return false;
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(cronSecret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function handleCronSync(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return jsonError("Unauthorized cron request", 401);
  }

  await ensureSchema();
  const accounts = await query<RowDataPacket[]>(
    `SELECT id, email_address, sync_interval_minutes, last_sync_at, last_sync_status, updated_at
     FROM email_accounts
     WHERE is_enabled = 1`
  );

  const results = [];
  for (const acc of accounts) {
    const id = Number(acc.id);
    const intervalMs = Math.max(5, Number(acc.sync_interval_minutes || 5)) * 60 * 1000;
    const lastSync = acc.last_sync_at ? new Date(acc.last_sync_at).getTime() : 0;
    const isSyncing =
      acc.last_sync_status === "syncing" &&
      Date.now() - new Date(acc.updated_at).getTime() < 2 * 60 * 1000;

    if (isSyncing) {
      results.push({ accountId: id, skipped: true, reason: "Already syncing" });
      continue;
    }

    // Allow slight jitter (30s) so 5-min cron always hits 5-min interval accounts
    if (lastSync > 0 && Date.now() - lastSync < intervalMs - 30000) {
      results.push({ accountId: id, skipped: true, reason: "Interval not elapsed" });
      continue;
    }

    const res = await syncAccount(id);
    results.push({ accountId: id, ...res });
  }

  return jsonOk({ ok: true, syncedAt: new Date().toISOString(), results });
}

export async function GET(req: NextRequest) {
  return handleCronSync(req);
}

export async function POST(req: NextRequest) {
  return handleCronSync(req);
}
