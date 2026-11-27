import { ImapFlow, type FetchMessageObject, type ListResponse } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { sanitizeEmailHtml } from "@/lib/sanitize";
import type {
  EmailAddress,
  EmailAttachmentMeta,
  EmailMessageDetail,
  SecurityMode,
  SpecialUseFolder,
} from "@/types/mail";

export interface ImapConfig {
  host: string;
  port: number;
  security: SecurityMode;
  username: string;
  password: string;
}

interface AccountRow extends RowDataPacket {
  id: number;
  user_id: number;
  email_address: string;
  display_name: string;
  username: string;
  imap_host: string;
  imap_port: number;
  imap_security: SecurityMode;
  imap_password_enc: string;
  is_enabled: number;
  last_sync_status: string;
  updated_at: Date;
}

export function createImapClient(cfg: ImapConfig): ImapFlow {
  const secure = cfg.security === "ssl";
  return new ImapFlow({
    host: cfg.host,
    port: cfg.port,
    secure,
    doSTARTTLS: cfg.security === "starttls" ? true : undefined,
    auth: {
      user: cfg.username,
      pass: cfg.password,
    },
    logger: false,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

export async function getImapConfigForAccount(
  accountId: number,
  userId?: number
): Promise<{ account: AccountRow; config: ImapConfig }> {
  const sql = userId
    ? "SELECT * FROM email_accounts WHERE id = ? AND user_id = ? LIMIT 1"
    : "SELECT * FROM email_accounts WHERE id = ? LIMIT 1";
  const params = userId ? [accountId, userId] : [accountId];
  const rows = await query<AccountRow[]>(sql, params);
  if (rows.length === 0) {
    throw new Error("Email account not found");
  }
  const acc = rows[0];
  return {
    account: acc,
    config: {
      host: acc.imap_host,
      port: Number(acc.imap_port),
      security: acc.imap_security,
      username: acc.username,
      password: decryptSecret(acc.imap_password_enc),
    },
  };
}

export async function testImapConnection(cfg: ImapConfig): Promise<{
  ok: boolean;
  foldersCount?: number;
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  const client = createImapClient(cfg);
  try {
    await client.connect();
    const list = await client.list();
    await client.logout();
    return {
      ok: true,
      foldersCount: list.length,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    try {
      client.close();
    } catch {
      // ignore
    }
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "IMAP connection failed",
    };
  }
}

function mapSpecialUse(folder: ListResponse): SpecialUseFolder {
  const su = (folder.specialUse || "").toLowerCase();
  if (su === "\\inbox" || folder.path.toUpperCase() === "INBOX") return "inbox";
  if (su === "\\sent") return "sent";
  if (su === "\\drafts") return "drafts";
  if (su === "\\trash") return "trash";
  if (su === "\\junk") return "junk";
  if (su === "\\archive") return "archive";

  const lower = folder.name.toLowerCase();
  const pathLower = folder.path.toLowerCase();
  if (pathLower === "inbox") return "inbox";
  if (lower === "sent" || lower === "sent items" || lower === "sent messages" || pathLower.endsWith(".sent")) {
    return "sent";
  }
  if (lower === "drafts" || lower === "draft" || pathLower.endsWith(".drafts")) return "drafts";
  if (lower === "trash" || lower === "deleted" || lower === "deleted items" || pathLower.endsWith(".trash")) {
    return "trash";
  }
  if (lower === "junk" || lower === "spam" || lower === "junk e-mail" || pathLower.endsWith(".junk") || pathLower.endsWith(".spam")) {
    return "junk";
  }
  if (lower === "archive" || pathLower.endsWith(".archive")) return "archive";
  return "custom";
}

function mapAddresses(list?: Array<{ name?: string; address?: string }>): EmailAddress[] {
  if (!list || !Array.isArray(list)) return [];
  return list
    .filter((item) => item.address)
    .map((item) => ({
      name: item.name || undefined,
      address: String(item.address),
    }));
}

function hasAttachmentsInStructure(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;
  const n = node as { disposition?: string; childNodes?: unknown[] };
  if (n.disposition && n.disposition.toLowerCase() === "attachment") return true;
  if (Array.isArray(n.childNodes)) {
    return n.childNodes.some((child) => hasAttachmentsInStructure(child));
  }
  return false;
}

function extractTextSnippet(rawSource?: Buffer): string {
  if (!rawSource) return "";
  const str = rawSource.toString("utf8");
  // Strip headers if present, then strip HTML tags and collapse whitespace
  const bodyIdx = str.indexOf("\r\n\r\n");
  const body = bodyIdx !== -1 ? str.slice(bodyIdx + 4) : str;
  const stripped = body
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/=\r?\n/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.slice(0, 240);
}

export async function syncAccount(accountId: number): Promise<{
  ok: boolean;
  syncedMessages: number;
  foldersSynced: number;
  error?: string;
}> {
  const { account, config } = await getImapConfigForAccount(accountId);
  if (!account.is_enabled) {
    return { ok: false, syncedMessages: 0, foldersSynced: 0, error: "Account is disabled" };
  }

  // Mark syncing
  await execute(
    "UPDATE email_accounts SET last_sync_status = 'syncing', last_sync_error = NULL WHERE id = ?",
    [accountId]
  );

  const client = createImapClient(config);
  let syncedMessages = 0;
  let foldersSynced = 0;

  try {
    await client.connect();
    const mailboxes = await client.list();

    // Upsert folder metadata
    const folderRows: Array<{ id: number; path: string; specialUse: SpecialUseFolder }> = [];
    for (const mb of mailboxes) {
      if (mb.flags?.has("\\Noselect")) continue;
      const specialUse = mapSpecialUse(mb);
      await execute(
        `INSERT INTO email_folder_metadata (account_id, path, name, special_use, delimiter)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           special_use = VALUES(special_use),
           delimiter = VALUES(delimiter)`,
        [accountId, mb.path, mb.name, specialUse, mb.delimiter || "."]
      );
      const [row] = await query<RowDataPacket[]>(
        "SELECT id FROM email_folder_metadata WHERE account_id = ? AND path = ? LIMIT 1",
        [accountId, mb.path]
      );
      if (row) {
        folderRows.push({ id: Number(row.id), path: mb.path, specialUse });
      }
    }

    // Prioritize standard folders first, cap total folders per sync to 10
    const priorityOrder: Record<SpecialUseFolder, number> = {
      inbox: 0,
      sent: 1,
      drafts: 2,
      archive: 3,
      junk: 4,
      trash: 5,
      custom: 6,
    };
    folderRows.sort((a, b) => priorityOrder[a.specialUse] - priorityOrder[b.specialUse]);
    const foldersToSync = folderRows.slice(0, 10);

    for (const folder of foldersToSync) {
      const lock = await client.getMailboxLock(folder.path);
      try {
        const mbInfo = client.mailbox;
        if (!mbInfo) continue;

        const uidValidity = Number(mbInfo.uidValidity || 0);
        const uidNext = Number(mbInfo.uidNext || 0);
        const exists = Number(mbInfo.exists || 0);

        const syncRows = await query<RowDataPacket[]>(
          "SELECT last_synced_uid, uid_validity FROM email_sync_states WHERE account_id = ? AND folder_id = ? LIMIT 1",
          [accountId, folder.id]
        );
        let lastSyncedUid = syncRows.length > 0 ? Number(syncRows[0].last_synced_uid) : 0;
        const prevUidValidity = syncRows.length > 0 && syncRows[0].uid_validity != null
          ? Number(syncRows[0].uid_validity)
          : null;

        // If UIDVALIDITY changed, purge cached metadata for this folder and re-sync
        if (prevUidValidity !== null && uidValidity > 0 && prevUidValidity !== uidValidity) {
          await execute("DELETE FROM email_message_metadata WHERE account_id = ? AND folder_id = ?", [
            accountId,
            folder.id,
          ]);
          lastSyncedUid = 0;
        }

        let maxUidSeen = lastSyncedUid;

        if (exists > 0) {
          let fetchRange: string | null = null;
          let useUid = true;

          if (lastSyncedUid === 0) {
            // Initial sync: fetch latest 100 messages by sequence number
            const startSeq = Math.max(1, exists - 99);
            fetchRange = `${startSeq}:*`;
            useUid = false;
          } else if (uidNext === 0 || uidNext > lastSyncedUid + 1) {
            fetchRange = `${lastSyncedUid + 1}:*`;
            useUid = true;
          }

          if (fetchRange) {
            const messages: FetchMessageObject[] = [];
            for await (const msg of client.fetch(
              fetchRange,
              {
                uid: true,
                envelope: true,
                flags: true,
                size: true,
                internalDate: true,
                bodyStructure: true,
                source: { start: 0, maxLength: 4096 },
              },
              { uid: useUid }
            )) {
              messages.push(msg);
            }

            for (const msg of messages) {
              if (!msg.uid || msg.uid <= lastSyncedUid) continue;
              if (msg.uid > maxUidSeen) maxUidSeen = msg.uid;

              const env = msg.envelope;
              const from = env?.from?.[0];
              const isRead = msg.flags?.has("\\Seen") ? 1 : 0;
              const isStarred = msg.flags?.has("\\Flagged") ? 1 : 0;
              const dateReceived = msg.internalDate ? new Date(msg.internalDate) : new Date();
              const dateSent = env?.date ? new Date(env.date) : null;
              const snippet = extractTextSnippet(msg.source);

              await execute(
                `INSERT INTO email_message_metadata (
                  account_id, folder_id, uid, message_id, in_reply_to, subject,
                  from_name, from_address, to_addresses, cc_addresses, bcc_addresses,
                  date_sent, date_received, snippet, has_attachments, is_read, is_starred, size_bytes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                  is_read = VALUES(is_read),
                  is_starred = VALUES(is_starred),
                  subject = VALUES(subject)`,
                [
                  accountId,
                  folder.id,
                  msg.uid,
                  env?.messageId || null,
                  env?.inReplyTo || null,
                  (env?.subject || "(No Subject)").slice(0, 1000),
                  from?.name ? String(from.name).slice(0, 255) : null,
                  (from?.address || "").slice(0, 255),
                  JSON.stringify(mapAddresses(env?.to)),
                  JSON.stringify(mapAddresses(env?.cc)),
                  JSON.stringify(mapAddresses(env?.bcc)),
                  dateSent,
                  dateReceived,
                  snippet,
                  hasAttachmentsInStructure(msg.bodyStructure) ? 1 : 0,
                  isRead,
                  isStarred,
                  Number(msg.size || 0),
                ]
              );
              syncedMessages += 1;
            }
          }

          // Reconcile flags & deletions for recent cached messages (last 100 sequence)
          const startSeq = Math.max(1, exists - 99);
          const liveUids = new Set<number>();
          for await (const msg of client.fetch(`${startSeq}:*`, { uid: true, flags: true }, { uid: false })) {
            if (!msg.uid) continue;
            liveUids.add(msg.uid);
            const isRead = msg.flags?.has("\\Seen") ? 1 : 0;
            const isStarred = msg.flags?.has("\\Flagged") ? 1 : 0;
            await execute(
              `UPDATE email_message_metadata
               SET is_read = ?, is_starred = ?
               WHERE account_id = ? AND folder_id = ? AND uid = ? AND (is_read != ? OR is_starred != ?)`,
              [isRead, isStarred, accountId, folder.id, msg.uid, isRead, isStarred]
            );
          }

          // Remove messages deleted on the server within the synced window
          if (liveUids.size > 0) {
            const minLiveUid = Math.min(...Array.from(liveUids));
            const cachedRows = await query<RowDataPacket[]>(
              "SELECT uid FROM email_message_metadata WHERE account_id = ? AND folder_id = ? AND uid >= ?",
              [accountId, folder.id, minLiveUid]
            );
            const deletedUids = cachedRows
              .map((r) => Number(r.uid))
              .filter((u) => !liveUids.has(u));
            if (deletedUids.length > 0) {
              const placeholders = deletedUids.map(() => "?").join(",");
              await execute(
                `DELETE FROM email_message_metadata WHERE account_id = ? AND folder_id = ? AND uid IN (${placeholders})`,
                [accountId, folder.id, ...deletedUids]
              );
            }
          }
        } else {
          // Folder is empty on server — clear cached messages
          await execute("DELETE FROM email_message_metadata WHERE account_id = ? AND folder_id = ?", [
            accountId,
            folder.id,
          ]);
        }

        const [unreadRow] = await query<RowDataPacket[]>(
          "SELECT COUNT(*) AS cnt FROM email_message_metadata WHERE account_id = ? AND folder_id = ? AND is_read = 0",
          [accountId, folder.id]
        );
        const unreadCount = Number(unreadRow?.cnt || 0);

        await execute(
          `UPDATE email_folder_metadata
           SET uid_validity = ?, uid_next = ?, total_messages = ?, unread_messages = ?, last_sync_at = NOW()
           WHERE id = ?`,
          [uidValidity || null, uidNext || null, exists, unreadCount, folder.id]
        );

        await execute(
          `INSERT INTO email_sync_states (account_id, folder_id, last_synced_uid, uid_validity, status, last_error)
           VALUES (?, ?, ?, ?, 'ok', NULL)
           ON DUPLICATE KEY UPDATE
             last_synced_uid = VALUES(last_synced_uid),
             uid_validity = VALUES(uid_validity),
             status = 'ok',
             last_error = NULL`,
          [accountId, folder.id, maxUidSeen, uidValidity || null]
        );

        foldersSynced += 1;
      } finally {
        lock.release();
      }
    }

    await execute(
      "UPDATE email_accounts SET last_sync_at = NOW(), last_sync_status = 'ok', last_sync_error = NULL WHERE id = ?",
      [accountId]
    );
    await client.logout();
    return { ok: true, syncedMessages, foldersSynced };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    await execute(
      "UPDATE email_accounts SET last_sync_status = 'error', last_sync_error = ? WHERE id = ?",
      [message.slice(0, 490), accountId]
    ).catch(() => {});
    try {
      client.close();
    } catch {
      // ignore
    }
    return { ok: false, syncedMessages, foldersSynced, error: message };
  }
}

interface CachedMessageBody {
  rawHtml: string | null;
  textBody: string | null;
  referencesHeader: string | null;
  attachments: EmailAttachmentMeta[];
}

const memoryBodyCache = new Map<number, CachedMessageBody>();
let bodyTableEnsured = false;

async function ensureBodyCacheTable() {
  if (bodyTableEnsured) return;
  await execute(
    `CREATE TABLE IF NOT EXISTS email_message_bodies (
      message_id BIGINT UNSIGNED NOT NULL,
      raw_html MEDIUMTEXT NULL,
      text_body MEDIUMTEXT NULL,
      references_header TEXT NULL,
      attachments_json JSON NULL,
      cached_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (message_id),
      CONSTRAINT fk_emb_message FOREIGN KEY (message_id) REFERENCES email_message_metadata(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  ).catch(() => {});
  bodyTableEnsured = true;
}

function buildDetailFromCachedBody(
  cached: CachedMessageBody,
  messageDbId: number,
  blockRemoteImages: boolean
): Partial<EmailMessageDetail> {
  const cidMap = new Map<string, string>();
  for (const att of cached.attachments) {
    if (att.contentId) {
      cidMap.set(att.contentId, `/api/messages/${messageDbId}/attachments/${att.id}`);
    }
  }
  let htmlSanitized: string | null = null;
  let hasRemoteImages = false;
  if (cached.rawHtml) {
    const res = sanitizeEmailHtml(cached.rawHtml, { blockRemoteImages, cidMap });
    htmlSanitized = res.html;
    hasRemoteImages = res.hasRemoteImages;
  }
  return {
    htmlSanitized,
    hasRemoteImages,
    textBody: cached.textBody,
    referencesHeader: cached.referencesHeader,
    attachments: cached.attachments,
  };
}

export async function fetchMessageDetail(
  accountId: number,
  folderPath: string,
  uid: number,
  messageDbId: number,
  blockRemoteImages: boolean
): Promise<Partial<EmailMessageDetail>> {
  const memHit = memoryBodyCache.get(messageDbId);
  if (memHit) {
    return buildDetailFromCachedBody(memHit, messageDbId, blockRemoteImages);
  }

  try {
    await ensureBodyCacheTable();
    const dbRows = await query<RowDataPacket[]>(
      `SELECT raw_html, text_body, references_header, attachments_json
       FROM email_message_bodies
       WHERE message_id = ?
       LIMIT 1`,
      [messageDbId]
    );
    if (dbRows.length > 0) {
      const r = dbRows[0];
      let attachments: EmailAttachmentMeta[] = [];
      if (r.attachments_json) {
        attachments =
          typeof r.attachments_json === "string"
            ? JSON.parse(r.attachments_json)
            : (r.attachments_json as EmailAttachmentMeta[]);
      }
      const cached: CachedMessageBody = {
        rawHtml: r.raw_html ? String(r.raw_html) : null,
        textBody: r.text_body ? String(r.text_body) : null,
        referencesHeader: r.references_header ? String(r.references_header) : null,
        attachments: Array.isArray(attachments) ? attachments : [],
      };
      if (memoryBodyCache.size >= 200) {
        const firstKey = memoryBodyCache.keys().next().value;
        if (firstKey !== undefined) memoryBodyCache.delete(firstKey);
      }
      memoryBodyCache.set(messageDbId, cached);
      return buildDetailFromCachedBody(cached, messageDbId, blockRemoteImages);
    }
  } catch {
    // Fall back to IMAP if cache lookup fails
  }

  const { config } = await getImapConfigForAccount(accountId);
  const client = createImapClient(config);
  try {
    await client.connect();
    const lock = await client.getMailboxLock(folderPath);
    try {
      const msg = await client.fetchOne(String(uid), { source: true, uid: true }, { uid: true });
      if (!msg || !msg.source) {
        throw new Error("Message not found on mail server");
      }
      const parsed: ParsedMail = await simpleParser(msg.source);

      const attachments: EmailAttachmentMeta[] = (parsed.attachments || []).map((att, idx) => {
        const attId = String(idx);
        const cid = att.contentId ? att.contentId.replace(/^<|>$/g, "") : undefined;
        const isInline = att.contentDisposition === "inline" || Boolean(cid);
        return {
          id: attId,
          filename: att.filename || `attachment-${idx + 1}`,
          contentType: att.contentType || "application/octet-stream",
          size: att.size || att.content?.length || 0,
          contentId: cid,
          inline: isInline,
        };
      });

      const refs = Array.isArray(parsed.references)
        ? parsed.references.join(" ")
        : parsed.references || null;

      const cached: CachedMessageBody = {
        rawHtml: parsed.html || null,
        textBody: parsed.text || null,
        referencesHeader: refs,
        attachments,
      };

      if (memoryBodyCache.size >= 200) {
        const firstKey = memoryBodyCache.keys().next().value;
        if (firstKey !== undefined) memoryBodyCache.delete(firstKey);
      }
      memoryBodyCache.set(messageDbId, cached);

      void execute(
        `INSERT INTO email_message_bodies (message_id, raw_html, text_body, references_header, attachments_json)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           raw_html = VALUES(raw_html),
           text_body = VALUES(text_body),
           references_header = VALUES(references_header),
           attachments_json = VALUES(attachments_json)`,
        [
          messageDbId,
          cached.rawHtml,
          cached.textBody,
          cached.referencesHeader,
          JSON.stringify(cached.attachments),
        ]
      ).catch(() => {});

      return buildDetailFromCachedBody(cached, messageDbId, blockRemoteImages);
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {
      try {
        client.close();
      } catch {
        // ignore
      }
    });
  }
}

export async function fetchAttachmentContent(
  accountId: number,
  folderPath: string,
  uid: number,
  attachmentIndex: number
): Promise<{ filename: string; contentType: string; content: Buffer; inline: boolean }> {
  const { config } = await getImapConfigForAccount(accountId);
  const client = createImapClient(config);
  try {
    await client.connect();
    const lock = await client.getMailboxLock(folderPath);
    try {
      const msg = await client.fetchOne(String(uid), { source: true, uid: true }, { uid: true });
      if (!msg || !msg.source) {
        throw new Error("Message not found on mail server");
      }
      const parsed = await simpleParser(msg.source);
      const att = parsed.attachments?.[attachmentIndex];
      if (!att) {
        throw new Error("Attachment not found");
      }
      return {
        filename: att.filename || `attachment-${attachmentIndex + 1}`,
        contentType: att.contentType || "application/octet-stream",
        content: att.content,
        inline: att.contentDisposition === "inline" || Boolean(att.contentId),
      };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {
      try {
        client.close();
      } catch {
        // ignore
      }
    });
  }
}

export async function updateImapFlags(
  accountId: number,
  folderPath: string,
  uid: number,
  flags: { isRead?: boolean; isStarred?: boolean }
): Promise<void> {
  const { config } = await getImapConfigForAccount(accountId);
  const client = createImapClient(config);
  try {
    await client.connect();
    const lock = await client.getMailboxLock(folderPath);
    try {
      if (flags.isRead !== undefined) {
        if (flags.isRead) {
          await client.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
        } else {
          await client.messageFlagsRemove(String(uid), ["\\Seen"], { uid: true });
        }
      }
      if (flags.isStarred !== undefined) {
        if (flags.isStarred) {
          await client.messageFlagsAdd(String(uid), ["\\Flagged"], { uid: true });
        } else {
          await client.messageFlagsRemove(String(uid), ["\\Flagged"], { uid: true });
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {
      try {
        client.close();
      } catch {
        // ignore
      }
    });
  }
}

export async function moveImapMessage(
  accountId: number,
  sourceFolderPath: string,
  uid: number,
  targetFolderPath: string
): Promise<void> {
  const { config } = await getImapConfigForAccount(accountId);
  const client = createImapClient(config);
  try {
    await client.connect();
    const lock = await client.getMailboxLock(sourceFolderPath);
    try {
      await client.messageMove(String(uid), targetFolderPath, { uid: true });
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {
      try {
        client.close();
      } catch {
        // ignore
      }
    });
  }
}

export async function deleteImapMessage(
  accountId: number,
  folderPath: string,
  uid: number
): Promise<void> {
  const { config } = await getImapConfigForAccount(accountId);
  const client = createImapClient(config);
  try {
    await client.connect();
    const lock = await client.getMailboxLock(folderPath);
    try {
      await client.messageDelete(String(uid), { uid: true });
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {
      try {
        client.close();
      } catch {
        // ignore
      }
    });
  }
}

export async function appendSentMessage(
  accountId: number,
  rawMime: Buffer
): Promise<void> {
  const rows = await query<RowDataPacket[]>(
    "SELECT path FROM email_folder_metadata WHERE account_id = ? AND special_use = 'sent' LIMIT 1",
    [accountId]
  );
  if (rows.length === 0) return;

  const { config } = await getImapConfigForAccount(accountId);
  const client = createImapClient(config);
  try {
    await client.connect();
    await client.append(String(rows[0].path), rawMime, ["\\Seen"]);
  } finally {
    await client.logout().catch(() => {
      try {
        client.close();
      } catch {
        // ignore
      }
    });
  }
}
