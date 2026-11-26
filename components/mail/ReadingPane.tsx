"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Reply,
  ReplyAll,
  Forward,
  Star,
  MailOpen,
  Mail,
  Trash2,
  Download,
  Paperclip,
  ShieldAlert,
  FileText,
  Code2,
  Loader2,
} from "lucide-react";
import type { EmailMessageDetail } from "@/types/mail";

interface Props {
  message: EmailMessageDetail | null;
  loading: boolean;
  error: string | null;
  onBack?: () => void;
  onReply: (mode: "reply" | "replyAll" | "forward", msg: EmailMessageDetail) => void;
  onToggleRead: (msg: EmailMessageDetail) => void;
  onToggleStar: (msg: EmailMessageDetail) => void;
  onDelete: (msg: EmailMessageDetail) => void;
  onLoadRemoteImages: (messageId: number) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ReadingPane({
  message,
  loading,
  error,
  onBack,
  onReply,
  onToggleRead,
  onToggleStar,
  onDelete,
  onLoadRemoteImages,
}: Props) {
  const [viewPlain, setViewPlain] = useState(false);

  const iframeSrcDoc = useMemo(() => {
    if (!message?.htmlSanitized) return "";
    // Wrap sanitized HTML in a clean, readable container inside a sandboxed iframe
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  body {
    margin: 0;
    padding: 4px 2px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.6;
    color: #202522;
    background: #ffffff;
    word-break: break-word;
  }
  img { max-width: 100%; height: auto; }
  a { color: #123D35; }
  pre, code { white-space: pre-wrap; font-family: ui-monospace, monospace; font-size: 13px; }
  blockquote { border-left: 2px solid #DDE4E0; margin: 8px 0; padding-left: 12px; color: #606A65; }
</style>
</head>
<body>${message.htmlSanitized}</body>
</html>`;
  }, [message?.htmlSanitized]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-[var(--text-muted)]">
        <Loader2 className="w-6 h-6 animate-spin mb-3 text-[#123D35] dark:text-[#00F5A0]" />
        <p className="text-xs font-mono">Fetching message from mail server…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-sm rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      </div>
    );
  }

  if (!message) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-10 h-10 rounded-full border border-[var(--border-hairline)] flex items-center justify-center mb-3 text-[var(--text-muted)]">
          <MailOpen className="w-5 h-5" />
        </div>
        <p className="font-heading font-semibold text-sm text-[var(--text-primary)]">
          Select a message to read
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-xs">
          Messages from all enabled mailboxes appear in your Unified Inbox or individual account folders.
        </p>
      </div>
    );
  }

  const downloadableAttachments = message.attachments.filter((a) => !a.inline || a.filename);

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-[var(--bg-surface)]">
      {/* Action Toolbar */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-app)]">
        <div className="flex items-center gap-1.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              aria-label="Back to list"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onReply("reply", message)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Reply className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reply</span>
          </button>
          <button
            type="button"
            onClick={() => onReply("replyAll", message)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <ReplyAll className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reply All</span>
          </button>
          <button
            type="button"
            onClick={() => onReply("forward", message)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Forward className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Forward</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {message.htmlSanitized && message.textBody && (
            <button
              type="button"
              onClick={() => setViewPlain((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title={viewPlain ? "View HTML" : "View Plain Text"}
            >
              {viewPlain ? <Code2 className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleStar(message)}
            className={`p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] cursor-pointer ${
              message.isStarred ? "text-amber-500" : "text-[var(--text-secondary)]"
            }`}
            title={message.isStarred ? "Unstar" : "Star"}
          >
            <Star className="w-4 h-4" fill={message.isStarred ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            onClick={() => onToggleRead(message)}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
            title={message.isRead ? "Mark as unread" : "Mark as read"}
          >
            {message.isRead ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => onDelete(message)}
            className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-secondary)] hover:text-red-500 cursor-pointer"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {/* Subject & Account Tag */}
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[11px] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] border border-[var(--border-hairline)]">
              {message.accountEmail}
            </span>
            {message.folderName && (
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {message.folderName}
              </span>
            )}
          </div>
          <h1 className="font-heading font-bold text-lg sm:text-xl text-[var(--text-primary)] leading-snug">
            {message.subject}
          </h1>
        </div>

        {/* Headers */}
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3.5 text-xs space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-semibold text-[var(--text-primary)]">
                {message.fromName || message.fromAddress}
              </span>{" "}
              {message.fromName && (
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  &lt;{message.fromAddress}&gt;
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {new Date(message.dateReceived).toLocaleString()}
            </span>
          </div>

          {message.toAddresses.length > 0 && (
            <div className="text-[var(--text-secondary)]">
              <span className="font-mono text-[10px] uppercase text-[var(--text-muted)] mr-1.5">
                To:
              </span>
              {message.toAddresses.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join(", ")}
            </div>
          )}

          {message.ccAddresses.length > 0 && (
            <div className="text-[var(--text-secondary)]">
              <span className="font-mono text-[10px] uppercase text-[var(--text-muted)] mr-1.5">
                CC:
              </span>
              {message.ccAddresses.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join(", ")}
            </div>
          )}
        </div>

        {/* Remote Images Banner */}
        {message.hasRemoteImages && !viewPlain && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Remote images are blocked to protect your privacy.</span>
            </div>
            <button
              type="button"
              onClick={() => onLoadRemoteImages(message.id)}
              className="shrink-0 font-semibold underline hover:no-underline cursor-pointer"
            >
              Load images
            </button>
          </div>
        )}

        {/* Attachments */}
        {downloadableAttachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {downloadableAttachments.map((att) => (
              <a
                key={att.id}
                href={`/api/messages/${message.id}/attachments/${att.id}?download=1`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] transition-colors"
              >
                <Paperclip className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span className="max-w-[200px] truncate">{att.filename}</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  {formatBytes(att.size)}
                </span>
                <Download className="w-3.5 h-3.5 text-[#123D35] dark:text-[#00F5A0]" />
              </a>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="pt-1">
          {!viewPlain && message.htmlSanitized ? (
            <iframe
              title="Email Content"
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              srcDoc={iframeSrcDoc}
              className="w-full min-h-[420px] rounded-lg border border-[var(--border-hairline)] bg-white"
            />
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)] bg-[var(--bg-app)] p-4 rounded-lg border border-[var(--border-hairline)]">
              {message.textBody || message.snippet || "(Empty message)"}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
