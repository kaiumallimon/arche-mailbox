import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { jsonOk, requireApiUser } from "@/lib/api-helpers";
import type { EmailAddress, EmailMessageMeta } from "@/types/mail";

export const dynamic = "force-dynamic";

function safeParseAddresses(raw: unknown): EmailAddress[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as EmailAddress[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const sp = req.nextUrl.searchParams;
  const view = sp.get("view") || "unified";
  const accountId = sp.get("accountId") ? Number(sp.get("accountId")) : null;
  const folderId = sp.get("folderId") ? Number(sp.get("folderId")) : null;
  const unreadOnly = sp.get("unread") === "true";
  const starredOnly = sp.get("starred") === "true";
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  const q = (sp.get("q") || "").trim();
  const page = Math.max(1, Number(sp.get("page") || "1"));
  const limit = Math.min(100, Math.max(10, Number(sp.get("limit") || "40")));
  const offset = (page - 1) * limit;

  const where: string[] = ["a.user_id = ?", "a.is_enabled = 1"];
  const params: unknown[] = [auth.user.id];

  if (accountId && Number.isInteger(accountId)) {
    where.push("m.account_id = ?");
    params.push(accountId);
  }

  if (folderId && Number.isInteger(folderId)) {
    where.push("m.folder_id = ?");
    params.push(folderId);
  } else {
    switch (view) {
      case "unified":
        where.push("f.special_use = 'inbox'");
        break;
      case "starred":
        where.push("m.is_starred = 1");
        where.push("f.special_use NOT IN ('trash', 'junk')");
        break;
      case "sent":
        where.push("f.special_use = 'sent'");
        break;
      case "drafts":
        where.push("f.special_use = 'drafts'");
        break;
      case "all":
        where.push("f.special_use NOT IN ('trash', 'junk')");
        break;
      default:
        where.push("f.special_use = 'inbox'");
    }
  }

  if (unreadOnly) {
    where.push("m.is_read = 0");
  }
  if (starredOnly) {
    where.push("m.is_starred = 1");
  }
  if (dateFrom) {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(dateFrom)
      ? (() => {
          const [y, m, d] = dateFrom.split("-").map(Number);
          return new Date(y, m - 1, d, 0, 0, 0, 0);
        })()
      : new Date(dateFrom);
    where.push("m.date_received >= ?");
    params.push(start);
  }
  if (dateTo) {
    const end = /^\d{4}-\d{2}-\d{2}$/.test(dateTo)
      ? (() => {
          const [y, m, d] = dateTo.split("-").map(Number);
          return new Date(y, m - 1, d, 23, 59, 59, 999);
        })()
      : (() => {
          const d = new Date(dateTo);
          d.setHours(23, 59, 59, 999);
          return d;
        })();
    where.push("m.date_received <= ?");
    params.push(end);
  }
  if (q) {
    where.push(
      "(m.subject LIKE ? OR m.from_name LIKE ? OR m.from_address LIKE ? OR CAST(m.to_addresses AS CHAR) LIKE ? OR m.snippet LIKE ?)"
    );
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }

  const whereSql = where.join(" AND ");

  const [countRow] = await query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total
     FROM email_message_metadata m
     INNER JOIN email_accounts a ON a.id = m.account_id
     INNER JOIN email_folder_metadata f ON f.id = m.folder_id
     WHERE ${whereSql}`,
    params
  );

  const rows = await query<RowDataPacket[]>(
    `SELECT
       m.*,
       a.email_address AS account_email,
       a.display_name AS account_display_name,
       f.path AS folder_path,
       f.name AS folder_name,
       f.special_use
     FROM email_message_metadata m
     INNER JOIN email_accounts a ON a.id = m.account_id
     INNER JOIN email_folder_metadata f ON f.id = m.folder_id
     WHERE ${whereSql}
     ORDER BY m.date_received DESC, m.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const messages: EmailMessageMeta[] = rows.map((r) => ({
    id: Number(r.id),
    accountId: Number(r.account_id),
    accountEmail: String(r.account_email),
    accountDisplayName: String(r.account_display_name),
    folderId: Number(r.folder_id),
    folderPath: String(r.folder_path),
    folderName: String(r.folder_name),
    specialUse: r.special_use,
    uid: Number(r.uid),
    messageId: r.message_id ? String(r.message_id) : null,
    inReplyTo: r.in_reply_to ? String(r.in_reply_to) : null,
    subject: String(r.subject || "(No Subject)"),
    fromName: r.from_name ? String(r.from_name) : null,
    fromAddress: String(r.from_address || ""),
    toAddresses: safeParseAddresses(r.to_addresses),
    ccAddresses: safeParseAddresses(r.cc_addresses),
    bccAddresses: safeParseAddresses(r.bcc_addresses),
    dateSent: r.date_sent ? new Date(r.date_sent).toISOString() : null,
    dateReceived: new Date(r.date_received).toISOString(),
    snippet: String(r.snippet || ""),
    hasAttachments: Boolean(r.has_attachments),
    isRead: Boolean(r.is_read),
    isStarred: Boolean(r.is_starred),
    sizeBytes: Number(r.size_bytes || 0),
  }));

  const total = Number(countRow?.total || 0);
  return jsonOk({
    messages,
    pagination: {
      page,
      limit,
      total,
      hasMore: offset + messages.length < total,
    },
  });
}
