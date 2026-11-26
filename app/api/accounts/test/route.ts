import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { testImapConnection } from "@/lib/mail/imap";
import { testSmtpConnection } from "@/lib/mail/smtp";
import { checkRateLimit } from "@/lib/rate-limit";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";
import type { SecurityMode } from "@/types/mail";

const testSchema = z.object({
  accountId: z.number().int().positive().optional(),
  protocol: z.enum(["imap", "smtp", "both"]).default("both"),
  imapHost: z.string().optional(),
  imapPort: z.number().int().optional(),
  imapSecurity: z.enum(["ssl", "starttls", "none"]).optional(),
  username: z.string().optional(),
  password: z.string().optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.number().int().optional(),
  smtpSecurity: z.enum(["ssl", "starttls", "none"]).optional(),
  smtpUsername: z.string().optional(),
  smtpPassword: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const rl = checkRateLimit(`test-conn:${auth.user.id}`, 20, 60 * 1000);
  if (!rl.allowed) {
    return jsonError(`Too many connection tests. Retry in ${rl.retryAfterSec}s.`, 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid test parameters", 400);
  }

  const d = parsed.data;
  let stored: RowDataPacket | null = null;

  if (d.accountId) {
    const rows = await query<RowDataPacket[]>(
      "SELECT * FROM email_accounts WHERE id = ? AND user_id = ? LIMIT 1",
      [d.accountId, auth.user.id]
    );
    if (rows.length === 0) {
      return jsonError("Account not found", 404);
    }
    stored = rows[0];
  }

  const result: {
    imap?: { ok: boolean; foldersCount?: number; latencyMs: number; error?: string };
    smtp?: { ok: boolean; latencyMs: number; error?: string };
  } = {};

  if (d.protocol === "imap" || d.protocol === "both") {
    const host = d.imapHost || (stored ? String(stored.imap_host) : "");
    const port = d.imapPort || (stored ? Number(stored.imap_port) : 993);
    const security: SecurityMode =
      d.imapSecurity || (stored ? stored.imap_security : "ssl");
    const username = d.username || (stored ? String(stored.username) : "");
    const password =
      d.password || (stored ? decryptSecret(String(stored.imap_password_enc)) : "");

    if (!host || !username || !password) {
      return jsonError("IMAP host, username, and password are required", 400);
    }
    result.imap = await testImapConnection({ host, port, security, username, password });
  }

  if (d.protocol === "smtp" || d.protocol === "both") {
    const host = d.smtpHost || (stored ? String(stored.smtp_host) : "");
    const port = d.smtpPort || (stored ? Number(stored.smtp_port) : 465);
    const security: SecurityMode =
      d.smtpSecurity || (stored ? stored.smtp_security : "ssl");
    const username =
      d.smtpUsername || d.username || (stored ? String(stored.smtp_username) : "");
    const password =
      d.smtpPassword ||
      d.password ||
      (stored ? decryptSecret(String(stored.smtp_password_enc)) : "");

    if (!host || !username || !password) {
      return jsonError("SMTP host, username, and password are required", 400);
    }
    result.smtp = await testSmtpConnection({ host, port, security, username, password });
  }

  return jsonOk(result);
}
