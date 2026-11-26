import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { appendSentMessage } from "@/lib/mail/imap";
import type { SecurityMode } from "@/types/mail";

export interface SmtpConfig {
  host: string;
  port: number;
  security: SecurityMode;
  username: string;
  password: string;
}

interface SmtpAccountRow extends RowDataPacket {
  id: number;
  email_address: string;
  display_name: string;
  smtp_host: string;
  smtp_port: number;
  smtp_security: SecurityMode;
  smtp_username: string;
  smtp_password_enc: string;
}

export function createSmtpTransport(cfg: SmtpConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.security === "ssl",
    requireTLS: cfg.security === "starttls",
    auth: {
      user: cfg.username,
      pass: cfg.password,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

export async function testSmtpConnection(cfg: SmtpConfig): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  const transport = createSmtpTransport(cfg);
  try {
    await transport.verify();
    transport.close();
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    transport.close();
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "SMTP connection failed",
    };
  }
}

export interface SendMailInput {
  accountId: number;
  userId: number;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  html?: string;
  text?: string;
  inReplyTo?: string;
  references?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType?: string;
  }>;
}

export async function sendMailViaAccount(input: SendMailInput): Promise<{
  messageId: string;
}> {
  const rows = await query<SmtpAccountRow[]>(
    `SELECT id, email_address, display_name, smtp_host, smtp_port, smtp_security, smtp_username, smtp_password_enc
     FROM email_accounts
     WHERE id = ? AND user_id = ? AND is_enabled = 1
     LIMIT 1`,
    [input.accountId, input.userId]
  );

  if (rows.length === 0) {
    throw new Error("Selected sending account not found or disabled");
  }

  const acc = rows[0];
  const cfg: SmtpConfig = {
    host: acc.smtp_host,
    port: Number(acc.smtp_port),
    security: acc.smtp_security,
    username: acc.smtp_username,
    password: decryptSecret(acc.smtp_password_enc),
  };

  const fromHeader = acc.display_name
    ? `"${acc.display_name.replace(/"/g, "")}" <${acc.email_address}>`
    : acc.email_address;

  const mailOptions = {
    from: fromHeader,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    bcc: input.bcc?.length ? input.bcc : undefined,
    subject: input.subject,
    html: input.html,
    text: input.text,
    inReplyTo: input.inReplyTo || undefined,
    references: input.references || undefined,
    attachments: input.attachments?.map((a) => ({
      filename: a.filename,
      content: a.content,
      contentType: a.contentType,
    })),
  };

  const transport = createSmtpTransport(cfg);
  try {
    const info = await transport.sendMail(mailOptions);

    // Best-effort append to IMAP Sent folder so sent emails appear in Sent immediately
    try {
      const composer = new MailComposer({
        ...mailOptions,
        messageId: info.messageId,
      });
      const rawBuffer = await composer.compile().build();
      await appendSentMessage(acc.id, rawBuffer);
    } catch {
      // Non-fatal if Sent folder append fails
    }

    return { messageId: info.messageId };
  } finally {
    transport.close();
  }
}
