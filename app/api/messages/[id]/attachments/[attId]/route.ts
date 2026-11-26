import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { fetchAttachmentContent } from "@/lib/mail/imap";
import { jsonError, requireApiUser } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; attId: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id, attId } = await context.params;
  const messageId = Number(id);
  const attIdx = Number(attId);
  if (!Number.isInteger(messageId) || messageId <= 0 || !Number.isInteger(attIdx) || attIdx < 0) {
    return jsonError("Invalid parameters", 400);
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT m.account_id, m.uid, f.path AS folder_path
     FROM email_message_metadata m
     INNER JOIN email_accounts a ON a.id = m.account_id
     INNER JOIN email_folder_metadata f ON f.id = m.folder_id
     WHERE m.id = ? AND a.user_id = ?
     LIMIT 1`,
    [messageId, auth.user.id]
  );

  if (rows.length === 0) {
    return jsonError("Message not found", 404);
  }

  const row = rows[0];
  try {
    const att = await fetchAttachmentContent(
      Number(row.account_id),
      String(row.folder_path),
      Number(row.uid),
      attIdx
    );

    const download = req.nextUrl.searchParams.get("download") === "1";
    const inlineReq = req.nextUrl.searchParams.get("inline") === "1";
    const safeFilename = att.filename.replace(/[\r\n"\\]/g, "_");
    const isSafeInlineType =
      (att.contentType.startsWith("image/") && att.contentType !== "image/svg+xml") ||
      att.contentType === "application/pdf" ||
      att.contentType === "text/plain";
    const disposition =
      !download && isSafeInlineType && (att.inline || inlineReq)
        ? `inline; filename="${safeFilename}"`
        : `attachment; filename="${safeFilename}"`;

    return new NextResponse(new Uint8Array(att.content), {
      status: 200,
      headers: {
        "Content-Type": att.contentType,
        "Content-Disposition": disposition,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Failed to fetch attachment", 502);
  }
}
