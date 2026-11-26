import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";
import type { EmailAccountPublic } from "@/types/mail";

export const dynamic = "force-dynamic";

const createAccountSchema = z.object({
  emailAddress: z.string().email(),
  displayName: z.string().min(1).max(150),
  username: z.string().min(1).max(255),
  password: z.string().min(1).max(512),
  imapHost: z.string().min(1).max(255),
  imapPort: z.number().int().min(1).max(65535).default(993),
  imapSecurity: z.enum(["ssl", "starttls", "none"]).default("ssl"),
  smtpHost: z.string().min(1).max(255),
  smtpPort: z.number().int().min(1).max(65535).default(465),
  smtpSecurity: z.enum(["ssl", "starttls", "none"]).default("ssl"),
  smtpUsername: z.string().max(255).optional(),
  smtpPassword: z.string().max(512).optional(),
  isEnabled: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  syncIntervalMinutes: z.number().int().min(5).max(1440).default(5),
});

export function mapAccountRow(r: RowDataPacket): EmailAccountPublic {
  return {
    id: Number(r.id),
    emailAddress: String(r.email_address),
    displayName: String(r.display_name),
    username: String(r.username),
    imapHost: String(r.imap_host),
    imapPort: Number(r.imap_port),
    imapSecurity: r.imap_security,
    smtpHost: String(r.smtp_host),
    smtpPort: Number(r.smtp_port),
    smtpSecurity: r.smtp_security,
    smtpUsername: String(r.smtp_username),
    isEnabled: Boolean(r.is_enabled),
    isDefault: Boolean(r.is_default),
    syncIntervalMinutes: Number(r.sync_interval_minutes),
    lastSyncAt: r.last_sync_at ? new Date(r.last_sync_at).toISOString() : null,
    lastSyncStatus: r.last_sync_status || "idle",
    lastSyncError: r.last_sync_error ? String(r.last_sync_error) : null,
    unreadCount: r.unread_count !== undefined ? Number(r.unread_count) : undefined,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const rows = await query<RowDataPacket[]>(
    `SELECT
       a.id, a.email_address, a.display_name, a.username,
       a.imap_host, a.imap_port, a.imap_security,
       a.smtp_host, a.smtp_port, a.smtp_security, a.smtp_username,
       a.is_enabled, a.is_default, a.sync_interval_minutes,
       a.last_sync_at, a.last_sync_status, a.last_sync_error,
       a.created_at, a.updated_at,
       COALESCE((
         SELECT SUM(f.unread_messages)
         FROM email_folder_metadata f
         WHERE f.account_id = a.id AND f.special_use = 'inbox'
       ), 0) AS unread_count
     FROM email_accounts a
     WHERE a.user_id = ?
     ORDER BY a.is_default DESC, a.id ASC`,
    [auth.user.id]
  );

  return jsonOk({ accounts: rows.map(mapAccountRow) });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = createAccountSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid account data", 400);
  }

  const data = parsed.data;
  const emailLower = data.emailAddress.toLowerCase().trim();
  const smtpUser = (data.smtpUsername || data.username).trim();
  const imapEnc = encryptSecret(data.password);
  const smtpEnc = encryptSecret(data.smtpPassword || data.password);

  if (data.isDefault) {
    await execute("UPDATE email_accounts SET is_default = 0 WHERE user_id = ?", [auth.user.id]);
  }

  try {
    const res = await execute(
      `INSERT INTO email_accounts (
        user_id, email_address, display_name, username,
        imap_host, imap_port, imap_security, imap_password_enc,
        smtp_host, smtp_port, smtp_security, smtp_username, smtp_password_enc,
        is_enabled, is_default, sync_interval_minutes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        auth.user.id,
        emailLower,
        data.displayName.trim(),
        data.username.trim(),
        data.imapHost.trim(),
        data.imapPort,
        data.imapSecurity,
        imapEnc,
        data.smtpHost.trim(),
        data.smtpPort,
        data.smtpSecurity,
        smtpUser,
        smtpEnc,
        data.isEnabled ? 1 : 0,
        data.isDefault ? 1 : 0,
        data.syncIntervalMinutes,
      ]
    );

    const [created] = await query<RowDataPacket[]>(
      `SELECT id, email_address, display_name, username,
              imap_host, imap_port, imap_security,
              smtp_host, smtp_port, smtp_security, smtp_username,
              is_enabled, is_default, sync_interval_minutes,
              last_sync_at, last_sync_status, last_sync_error, created_at, updated_at
       FROM email_accounts WHERE id = ? LIMIT 1`,
      [res.insertId]
    );

    return jsonOk({ account: mapAccountRow(created) }, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save account";
    if (msg.includes("Duplicate entry")) {
      return jsonError("This email address is already configured", 409);
    }
    return jsonError(msg, 500);
  }
}
