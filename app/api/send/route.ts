import { NextRequest } from "next/server";
import { execute } from "@/lib/db";
import { sendMailViaAccount } from "@/lib/mail/smtp";
import { sanitizeEmailHtml } from "@/lib/sanitize";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";

const MAX_TOTAL_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB

function parseRecipientList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const contentType = req.headers.get("content-type") || "";
  let accountId = 0;
  let to: string[] = [];
  let cc: string[] = [];
  let bcc: string[] = [];
  let subject = "";
  let html = "";
  let text = "";
  let inReplyTo: string | undefined;
  let references: string | undefined;
  let draftId: number | undefined;
  const attachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [];

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    accountId = Number(form.get("accountId") || "0");
    to = parseRecipientList(String(form.get("to") || ""));
    cc = parseRecipientList(String(form.get("cc") || ""));
    bcc = parseRecipientList(String(form.get("bcc") || ""));
    subject = String(form.get("subject") || "").trim();
    html = String(form.get("html") || "");
    text = String(form.get("text") || "");
    inReplyTo = form.get("inReplyTo") ? String(form.get("inReplyTo")) : undefined;
    references = form.get("references") ? String(form.get("references")) : undefined;
    draftId = form.get("draftId") ? Number(form.get("draftId")) : undefined;

    let totalBytes = 0;
    const files = form.getAll("attachments");
    for (const item of files) {
      if (item instanceof File && item.size > 0) {
        totalBytes += item.size;
        if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
          return jsonError("Total attachments size exceeds 20 MB limit", 400);
        }
        const buf = Buffer.from(await item.arrayBuffer());
        attachments.push({
          filename: item.name || "attachment",
          content: buf,
          contentType: item.type || "application/octet-stream",
        });
      }
    }
  } else {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonError("Invalid request body", 400);
    }
    accountId = Number(body.accountId || 0);
    to = Array.isArray(body.to)
      ? body.to.map(String)
      : parseRecipientList(String(body.to || ""));
    cc = Array.isArray(body.cc)
      ? body.cc.map(String)
      : parseRecipientList(String(body.cc || ""));
    bcc = Array.isArray(body.bcc)
      ? body.bcc.map(String)
      : parseRecipientList(String(body.bcc || ""));
    subject = String(body.subject || "").trim();
    html = String(body.html || "");
    text = String(body.text || "");
    inReplyTo = body.inReplyTo ? String(body.inReplyTo) : undefined;
    references = body.references ? String(body.references) : undefined;
    draftId = body.draftId ? Number(body.draftId) : undefined;
  }

  if (!Number.isInteger(accountId) || accountId <= 0) {
    return jsonError("Please select a sending account", 400);
  }
  if (to.length === 0 && cc.length === 0 && bcc.length === 0) {
    return jsonError("At least one valid recipient is required", 400);
  }
  if (!subject) {
    return jsonError("Subject is required", 400);
  }

  const sanitizedHtml = html
    ? sanitizeEmailHtml(html, { blockRemoteImages: false }).html
    : undefined;

  try {
    const res = await sendMailViaAccount({
      accountId,
      userId: auth.user.id,
      to,
      cc,
      bcc,
      subject,
      html: sanitizedHtml,
      text: text || undefined,
      inReplyTo,
      references,
      attachments,
    });

    if (draftId && Number.isInteger(draftId)) {
      await execute("DELETE FROM email_drafts WHERE id = ? AND user_id = ?", [
        draftId,
        auth.user.id,
      ]).catch(() => {});
    }

    return jsonOk({ ok: true, messageId: res.messageId });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Failed to send email", 502);
  }
}
