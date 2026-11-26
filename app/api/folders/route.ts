import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { jsonOk, requireApiUser } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const accountIdParam = req.nextUrl.searchParams.get("accountId");
  const accountId = accountIdParam ? Number(accountIdParam) : null;

  const sql = accountId
    ? `SELECT f.* FROM email_folder_metadata f
       INNER JOIN email_accounts a ON a.id = f.account_id
       WHERE a.user_id = ? AND a.id = ?
       ORDER BY FIELD(f.special_use, 'inbox', 'sent', 'drafts', 'archive', 'junk', 'trash', 'custom'), f.name ASC`
    : `SELECT f.* FROM email_folder_metadata f
       INNER JOIN email_accounts a ON a.id = f.account_id
       WHERE a.user_id = ? AND a.is_enabled = 1
       ORDER BY a.id ASC, FIELD(f.special_use, 'inbox', 'sent', 'drafts', 'archive', 'junk', 'trash', 'custom'), f.name ASC`;

  const params = accountId ? [auth.user.id, accountId] : [auth.user.id];
  const rows = await query<RowDataPacket[]>(sql, params);

  return jsonOk({
    folders: rows.map((r) => ({
      id: Number(r.id),
      accountId: Number(r.account_id),
      path: String(r.path),
      name: String(r.name),
      specialUse: r.special_use,
      delimiter: String(r.delimiter || "."),
      uidValidity: r.uid_validity !== null ? Number(r.uid_validity) : null,
      uidNext: r.uid_next !== null ? Number(r.uid_next) : null,
      totalMessages: Number(r.total_messages || 0),
      unreadMessages: Number(r.unread_messages || 0),
      lastSyncAt: r.last_sync_at ? new Date(r.last_sync_at).toISOString() : null,
    })),
  });
}
