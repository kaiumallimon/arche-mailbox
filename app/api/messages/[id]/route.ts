import { NextRequest } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import {
  deleteImapMessage,
  fetchMessageDetail,
  moveImapMessage,
  updateImapFlags,
} from "@/lib/mail/imap";
import { jsonError, jsonOk, requireApiUser } from "@/lib/api-helpers";
import type { EmailAddress } from "@/types/mail";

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

async function getOwnedMessage(messageId: number, userId: number) {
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
     WHERE m.id = ? AND a.user_id = ?
     LIMIT 1`,
    [messageId, userId]
  );
  return rows[0] || null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const messageId = Number(id);
  if (!Number.isInteger(messageId) || messageId <= 0) {
    return jsonError("Invalid message ID", 400);
  }

  const row = await getOwnedMessage(messageId, auth.user.id);
  if (!row) {
    return jsonError("Message not found", 404);
  }

  const allowRemote = req.nextUrl.searchParams.get("allowRemote") === "true";
  const isPrefetch = req.nextUrl.searchParams.get("prefetch") === "true";
  const prefRows = await query<RowDataPacket[]>(
    "SELECT block_remote_images FROM user_preferences WHERE user_id = ? LIMIT 1",
    [auth.user.id]
  );
  const blockRemoteImages = allowRemote
    ? false
    : prefRows.length > 0
      ? Boolean(prefRows[0].block_remote_images)
      : true;

  try {
    const detail = await fetchMessageDetail(
      Number(row.account_id),
      String(row.folder_path),
      Number(row.uid),
      messageId,
      blockRemoteImages
    );

    // Mark as read automatically if currently unread (skip on background prefetch)
    if (!row.is_read && !isPrefetch) {
      await execute("UPDATE email_message_metadata SET is_read = 1 WHERE id = ?", [messageId]);
      await execute(
        "UPDATE email_folder_metadata SET unread_messages = GREATEST(0, unread_messages - 1) WHERE id = ?",
        [row.folder_id]
      );
      updateImapFlags(Number(row.account_id), String(row.folder_path), Number(row.uid), {
        isRead: true,
      }).catch(() => {});
    }

    return jsonOk({
      message: {
        id: Number(row.id),
        accountId: Number(row.account_id),
        accountEmail: String(row.account_email),
        accountDisplayName: String(row.account_display_name),
        folderId: Number(row.folder_id),
        folderPath: String(row.folder_path),
        folderName: String(row.folder_name),
        specialUse: row.special_use,
        uid: Number(row.uid),
        messageId: row.message_id ? String(row.message_id) : null,
        inReplyTo: row.in_reply_to ? String(row.in_reply_to) : null,
        subject: String(row.subject || "(No Subject)"),
        fromName: row.from_name ? String(row.from_name) : null,
        fromAddress: String(row.from_address || ""),
        toAddresses: safeParseAddresses(row.to_addresses),
        ccAddresses: safeParseAddresses(row.cc_addresses),
        bccAddresses: safeParseAddresses(row.bcc_addresses),
        dateSent: row.date_sent ? new Date(row.date_sent).toISOString() : null,
        dateReceived: new Date(row.date_received).toISOString(),
        snippet: String(row.snippet || ""),
        hasAttachments: Boolean(row.has_attachments),
        isRead: true,
        isStarred: Boolean(row.is_starred),
        sizeBytes: Number(row.size_bytes || 0),
        htmlSanitized: detail.htmlSanitized ?? null,
        hasRemoteImages: detail.hasRemoteImages ?? false,
        textBody: detail.textBody ?? null,
        referencesHeader: detail.referencesHeader ?? null,
        attachments: detail.attachments ?? [],
      },
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load message from mail server",
      502
    );
  }
}

const patchSchema = z.object({
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  moveToFolderId: z.number().int().positive().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const messageId = Number(id);
  if (!Number.isInteger(messageId) || messageId <= 0) {
    return jsonError("Invalid message ID", 400);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid update payload", 400);
  }

  const row = await getOwnedMessage(messageId, auth.user.id);
  if (!row) {
    return jsonError("Message not found", 404);
  }

  const { isRead, isStarred, moveToFolderId } = parsed.data;

  if (isRead !== undefined || isStarred !== undefined) {
    await updateImapFlags(Number(row.account_id), String(row.folder_path), Number(row.uid), {
      isRead,
      isStarred,
    });
    const sets: string[] = [];
    const params: unknown[] = [];
    if (isRead !== undefined) {
      sets.push("is_read = ?");
      params.push(isRead ? 1 : 0);
    }
    if (isStarred !== undefined) {
      sets.push("is_starred = ?");
      params.push(isStarred ? 1 : 0);
    }
    params.push(messageId);
    await execute(`UPDATE email_message_metadata SET ${sets.join(", ")} WHERE id = ?`, params);

    if (isRead !== undefined && Boolean(row.is_read) !== isRead) {
      const delta = isRead ? -1 : 1;
      await execute(
        "UPDATE email_folder_metadata SET unread_messages = GREATEST(0, CAST(unread_messages AS SIGNED) + ?) WHERE id = ?",
        [delta, row.folder_id]
      );
    }
  }

  if (moveToFolderId !== undefined) {
    const targetRows = await query<RowDataPacket[]>(
      "SELECT id, path FROM email_folder_metadata WHERE id = ? AND account_id = ? LIMIT 1",
      [moveToFolderId, row.account_id]
    );
    if (targetRows.length === 0) {
      return jsonError("Target folder not found on this account", 404);
    }
    await moveImapMessage(
      Number(row.account_id),
      String(row.folder_path),
      Number(row.uid),
      String(targetRows[0].path)
    );
    await execute("DELETE FROM email_message_metadata WHERE id = ?", [messageId]);
  }

  return jsonOk({ ok: true });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const messageId = Number(id);
  if (!Number.isInteger(messageId) || messageId <= 0) {
    return jsonError("Invalid message ID", 400);
  }

  const row = await getOwnedMessage(messageId, auth.user.id);
  if (!row) {
    return jsonError("Message not found", 404);
  }

  // If not already in trash, move to Trash folder if one exists
  if (row.special_use !== "trash") {
    const trashRows = await query<RowDataPacket[]>(
      "SELECT id, path FROM email_folder_metadata WHERE account_id = ? AND special_use = 'trash' LIMIT 1",
      [row.account_id]
    );
    if (trashRows.length > 0) {
      await moveImapMessage(
        Number(row.account_id),
        String(row.folder_path),
        Number(row.uid),
        String(trashRows[0].path)
      );
      await execute("DELETE FROM email_message_metadata WHERE id = ?", [messageId]);
      return jsonOk({ ok: true, movedToTrash: true });
    }
  }

  // Otherwise permanently delete from IMAP folder
  await deleteImapMessage(Number(row.account_id), String(row.folder_path), Number(row.uid));
  await execute("DELETE FROM email_message_metadata WHERE id = ?", [messageId]);
  return jsonOk({ ok: true, deleted: true });
}
