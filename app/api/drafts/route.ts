import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const draftSchema = z.object({
  id: z.number().int().positive().optional(),
  accountId: z.number().int().positive(),
  to: z.array(z.object({ name: z.string().optional(), address: z.string() })).default([]),
  cc: z.array(z.object({ name: z.string().optional(), address: z.string() })).default([]),
  bcc: z.array(z.object({ name: z.string().optional(), address: z.string() })).default([]),
  subject: z.string().max(1000).default(""),
  bodyHtml: z.string().max(500000).default(""),
  bodyText: z.string().max(500000).default(""),
  inReplyTo: z.string().nullable().optional(),
  referencesHeader: z.string().nullable().optional(),
});

function parseAddr(raw: unknown) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return [];
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const rows = await query<RowDataPacket[]>(
    `SELECT d.*, a.email_address AS account_email
     FROM email_drafts d
     INNER JOIN email_accounts a ON a.id = d.account_id
     WHERE d.user_id = ?
     ORDER BY d.updated_at DESC`,
    [auth.user.id]
  );

  return jsonOk({
    drafts: rows.map((r) => ({
      id: Number(r.id),
      accountId: Number(r.account_id),
      accountEmail: String(r.account_email),
      toAddresses: parseAddr(r.to_addresses),
      ccAddresses: parseAddr(r.cc_addresses),
      bccAddresses: parseAddr(r.bcc_addresses),
      subject: String(r.subject || ""),
      bodyHtml: String(r.body_html || ""),
      bodyText: String(r.body_text || ""),
      inReplyTo: r.in_reply_to ? String(r.in_reply_to) : null,
      referencesHeader: r.references_header ? String(r.references_header) : null,
      updatedAt: new Date(r.updated_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
    })),
  });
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

  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid draft payload", 400);
  }

  const d = parsed.data;
  if (d.id) {
    await execute(
      `UPDATE email_drafts
       SET account_id = ?, to_addresses = ?, cc_addresses = ?, bcc_addresses = ?,
           subject = ?, body_html = ?, body_text = ?, in_reply_to = ?, references_header = ?
       WHERE id = ? AND user_id = ?`,
      [
        d.accountId,
        JSON.stringify(d.to),
        JSON.stringify(d.cc),
        JSON.stringify(d.bcc),
        d.subject,
        d.bodyHtml,
        d.bodyText,
        d.inReplyTo || null,
        d.referencesHeader || null,
        d.id,
        auth.user.id,
      ]
    );
    return jsonOk({ id: d.id });
  }

  const res = await execute(
    `INSERT INTO email_drafts (
      user_id, account_id, to_addresses, cc_addresses, bcc_addresses,
      subject, body_html, body_text, in_reply_to, references_header
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      auth.user.id,
      d.accountId,
      JSON.stringify(d.to),
      JSON.stringify(d.cc),
      JSON.stringify(d.bcc),
      d.subject,
      d.bodyHtml,
      d.bodyText,
      d.inReplyTo || null,
      d.referencesHeader || null,
    ]
  );

  return jsonOk({ id: res.insertId }, 201);
}
