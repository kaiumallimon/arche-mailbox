"use client";

import React, { useMemo, useRef, useState } from "react";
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

function getInitials(name: string | null, email: string): string {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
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
  const [iframeHeight, setIframeHeight] = useState<number>(360);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const iframeSrcDoc = useMemo(() => {
    if (!message?.htmlSanitized) return "";
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    overflow-x: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.65;
    color: #202522;
    background: transparent;
    word-break: break-word;
  }
  img { max-width: 100% !important; height: auto !important; }
  table { max-width: 100% !important; }
  a { color: #123D35; }
  pre, code { white-space: pre-wrap; font-family: ui-monospace, monospace; font-size: 13px; max-width: 100%; }
  blockquote { border-left: 2px solid #DDE4E0; margin: 10px 0; padding-left: 12px; color: #606A65; }
</style>
</head>
<body>${message.htmlSanitized}</body>
</html>`;
  }, [message?.htmlSanitized]);

  function handleIframeLoad() {
    const doc = iframeRef.current?.contentWindow?.document;
    if (!doc) return;
    const h = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight, 180);
    setIframeHeight(h + 16);
  }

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
    <div className="flex-1 flex flex-col min-w-0 h-full bg-background-primary-default">
      {/* Native Gmail-style Top Action Bar */}
      <div className="flex items-center justify-between gap-2 px-5 py-2 border-b border-[var(--border-hairline)] bg-background-secondary-default shrink-0">
        <div className="flex items-center gap-1">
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Reply className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reply</span>
          </button>
          <button
            type="button"
            onClick={() => onReply("replyAll", message)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <ReplyAll className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reply All</span>
          </button>
          <button
            type="button"
            onClick={() => onReply("forward", message)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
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

      {/* Single Seamless Scrollable Reading Canvas (No nested scrollbars) */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Subject + Folder/Account Pill */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]">
                {message.accountEmail}
              </span>
              {message.folderName && (
                <span className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-[var(--bg-app)] text-[var(--text-muted)]">
                  {message.folderName}
                </span>
              )}
            </div>
            <h1 className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)] leading-snug">
              {message.subject}
            </h1>
          </div>

          {/* Native Gmail-style Sender Row */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#123D35] dark:bg-[#00F5A0] text-white dark:text-[#080C0B] flex items-center justify-center text-xs font-bold shrink-0">
                {getInitials(message.fromName, message.fromAddress)}
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {message.fromName || message.fromAddress}
                  </span>
                  {message.fromName && (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      &lt;{message.fromAddress}&gt;
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  to{" "}
                  {message.toAddresses.length > 0
                    ? message.toAddresses.map((a) => a.name || a.address).join(", ")
                    : message.accountEmail}
                  {message.ccAddresses.length > 0 &&
                    ` · cc: ${message.ccAddresses.map((a) => a.name || a.address).join(", ")}`}
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0 pt-0.5">
              {new Date(message.dateReceived).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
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

          {/* Seamless Email Body (auto-sized iframe, no inner card/scrollbars) */}
          {!viewPlain && message.htmlSanitized ? (
            <div className="rounded-xl bg-white p-5 sm:p-6">
              <iframe
                ref={iframeRef}
                title="Email Content"
                sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                scrolling="no"
                onLoad={handleIframeLoad}
                srcDoc={iframeSrcDoc}
                style={{ height: `${iframeHeight}px` }}
                className="w-full border-0 block overflow-hidden"
              />
            </div>
          ) : (
            <div className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap font-sans py-2">
              {message.textBody || message.snippet || "(Empty message)"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
