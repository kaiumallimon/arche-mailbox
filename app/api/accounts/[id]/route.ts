import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";
import { mapAccountRow } from "@/app/api/accounts/route";

const updateAccountSchema = z.object({
  displayName: z.string().min(1).max(150).optional(),
  username: z.string().min(1).max(255).optional(),
  password: z.string().min(1).max(512).optional(),
  imapHost: z.string().min(1).max(255).optional(),
  imapPort: z.number().int().min(1).max(65535).optional(),
  imapSecurity: z.enum(["ssl", "starttls", "none"]).optional(),
  smtpHost: z.string().min(1).max(255).optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  smtpSecurity: z.enum(["ssl", "starttls", "none"]).optional(),
  smtpUsername: z.string().min(1).max(255).optional(),
  smtpPassword: z.string().min(1).max(512).optional(),
  isEnabled: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  syncIntervalMinutes: z.number().int().min(5).max(1440).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const accountId = Number(id);
  if (!Number.isInteger(accountId) || accountId <= 0) {
    return jsonError("Invalid account ID", 400);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid update payload", 400);
  }

  const existing = await query<RowDataPacket[]>(
    "SELECT id FROM email_accounts WHERE id = ? AND user_id = ? LIMIT 1",
    [accountId, auth.user.id]
  );
  if (existing.length === 0) {
    return jsonError("Account not found", 404);
  }

  const d = parsed.data;
  if (d.isDefault) {
    await execute("UPDATE email_accounts SET is_default = 0 WHERE user_id = ?", [auth.user.id]);
  }

  const sets: string[] = [];
  const params: unknown[] = [];

  if (d.displayName !== undefined) { sets.push("display_name = ?"); params.push(d.displayName.trim()); }
  if (d.username !== undefined) { sets.push("username = ?"); params.push(d.username.trim()); }
  if (d.password !== undefined) { sets.push("imap_password_enc = ?"); params.push(encryptSecret(d.password)); }
  if (d.imapHost !== undefined) { sets.push("imap_host = ?"); params.push(d.imapHost.trim()); }
  if (d.imapPort !== undefined) { sets.push("imap_port = ?"); params.push(d.imapPort); }
  if (d.imapSecurity !== undefined) { sets.push("imap_security = ?"); params.push(d.imapSecurity); }
  if (d.smtpHost !== undefined) { sets.push("smtp_host = ?"); params.push(d.smtpHost.trim()); }
  if (d.smtpPort !== undefined) { sets.push("smtp_port = ?"); params.push(d.smtpPort); }
  if (d.smtpSecurity !== undefined) { sets.push("smtp_security = ?"); params.push(d.smtpSecurity); }
  if (d.smtpUsername !== undefined) { sets.push("smtp_username = ?"); params.push(d.smtpUsername.trim()); }
  if (d.smtpPassword !== undefined) { sets.push("smtp_password_enc = ?"); params.push(encryptSecret(d.smtpPassword)); }
  else if (d.password !== undefined) { sets.push("smtp_password_enc = ?"); params.push(encryptSecret(d.password)); }
  if (d.isEnabled !== undefined) { sets.push("is_enabled = ?"); params.push(d.isEnabled ? 1 : 0); }
  if (d.isDefault !== undefined) { sets.push("is_default = ?"); params.push(d.isDefault ? 1 : 0); }
  if (d.syncIntervalMinutes !== undefined) { sets.push("sync_interval_minutes = ?"); params.push(d.syncIntervalMinutes); }

  if (sets.length > 0) {
    params.push(accountId, auth.user.id);
    await execute(`UPDATE email_accounts SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`, params);
  }

  const [updated] = await query<RowDataPacket[]>(
    `SELECT id, email_address, display_name, username,
            imap_host, imap_port, imap_security,
            smtp_host, smtp_port, smtp_security, smtp_username,
            is_enabled, is_default, sync_interval_minutes,
            last_sync_at, last_sync_status, last_sync_error, created_at, updated_at
     FROM email_accounts WHERE id = ? LIMIT 1`,
    [accountId]
  );

  return jsonOk({ account: mapAccountRow(updated) });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const accountId = Number(id);
  if (!Number.isInteger(accountId) || accountId <= 0) {
    return jsonError("Invalid account ID", 400);
  }

  const res = await execute("DELETE FROM email_accounts WHERE id = ? AND user_id = ?", [
    accountId,
    auth.user.id,
  ]);
  if (res.affectedRows === 0) {
    return jsonError("Account not found", 404);
  }
  return jsonOk({ ok: true });
}
