import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { syncAccount } from "@/lib/mail/imap";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";

const syncSchema = z.object({
  accountId: z.number().int().positive().optional(),
  force: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // allow empty body
  }

  const parsed = syncSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid sync request", 400);
  }

  const { accountId, force } = parsed.data;
  const sql = accountId
    ? "SELECT id, email_address, last_sync_at, last_sync_status, updated_at FROM email_accounts WHERE id = ? AND user_id = ? AND is_enabled = 1"
    : "SELECT id, email_address, last_sync_at, last_sync_status, updated_at FROM email_accounts WHERE user_id = ? AND is_enabled = 1";
  const params = accountId ? [accountId, auth.user.id] : [auth.user.id];

  const accounts = await query<RowDataPacket[]>(sql, params);
  if (accounts.length === 0) {
    return jsonOk({ results: [], message: "No enabled accounts to sync" });
  }

  const results = [];
  for (const acc of accounts) {
    const id = Number(acc.id);
    const lastSync = acc.last_sync_at ? new Date(acc.last_sync_at).getTime() : 0;
    const isSyncing =
      acc.last_sync_status === "syncing" &&
      Date.now() - new Date(acc.updated_at).getTime() < 2 * 60 * 1000;

    if (isSyncing) {
      results.push({ accountId: id, email: acc.email_address, skipped: true, reason: "Already syncing" });
      continue;
    }

    if (!force && lastSync > 0 && Date.now() - lastSync < 20000) {
      results.push({ accountId: id, email: acc.email_address, skipped: true, reason: "Cooldown" });
      continue;
    }

    const res = await syncAccount(id);
    results.push({ accountId: id, email: acc.email_address, ...res });
  }

  return jsonOk({ results });
}
