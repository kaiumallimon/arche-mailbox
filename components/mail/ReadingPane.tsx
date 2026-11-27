"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  File,
  Image as ImageIcon,
  Eye,
} from "lucide-react";
import { CloseButton } from "@/components/base/buttons/close-button";
import type { EmailAttachmentMeta, EmailMessageDetail } from "@/types/mail";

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

function isPreviewableImage(ct: string): boolean {
  return ct.startsWith("image/") && ct !== "image/svg+xml";
}

function isPreviewableDoc(ct: string): boolean {
  return ct === "application/pdf" || ct === "text/plain";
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
  const [previewAttachment, setPreviewAttachment] = useState<EmailAttachmentMeta | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const bodyWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPreviewAttachment(null);
  }, [message?.id]);

  useEffect(() => {
    if (!previewAttachment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewAttachment(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewAttachment]);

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
    max-width: 100%;
    height: auto !important;
    min-height: 0 !important;
    overflow-x: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.65;
    color: #202522;
    background: transparent;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  body { display: flow-root; }
  img { max-width: 100% !important; height: auto !important; }
  table, tbody, thead, tfoot, tr, td, th, div, section, article {
    max-width: 100% !important;
    min-width: 0 !important;
  }
  table[width], td[width], th[width] {
    width: auto !important;
    max-width: 100% !important;
  }
  a { color: #123D35; overflow-wrap: anywhere; }
  pre, code { white-space: pre-wrap; font-family: ui-monospace, monospace; font-size: 13px; max-width: 100%; overflow-wrap: anywhere; }
  blockquote { border-left: 2px solid #DDE4E0; margin: 10px 0; padding-left: 12px; color: #606A65; }
</style>
</head>
<body>${message.htmlSanitized}</body>
</html>`;
  }, [message?.htmlSanitized]);

  function measureIframeHeight() {
    const doc = iframeRef.current?.contentWindow?.document;
    const body = doc?.body;
    if (!body) return;
    const contentHeight = Math.ceil(body.getBoundingClientRect().height);
    const nextHeight = Math.max(contentHeight + 8, 80);
    setIframeHeight((prev) => (Math.abs(prev - nextHeight) > 2 ? nextHeight : prev));
  }

  useEffect(() => {
    setIframeHeight(200);
    const onResize = () => measureIframeHeight();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [message?.id, viewPlain]);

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
    <div className="flex-1 flex flex-col min-w-0 h-full bg-background-secondary-default">
      {/* Native Gmail-style Top Action Bar */}
      <div className="h-11 flex items-center justify-between gap-2 px-5 border-b border-[var(--border-hairline)] bg-background-secondary-default shrink-0">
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

      {/* Single Seamless Scrollable Reading Canvas */}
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

          {/* Seamless Email Body */}
          {!viewPlain && message.htmlSanitized ? (
            <div ref={bodyWrapperRef} className="w-full rounded-xl bg-white p-4 sm:p-6 overflow-hidden">
              <iframe
                ref={iframeRef}
                title="Email Content"
                sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                scrolling="no"
                onLoad={measureIframeHeight}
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

          {/* Bottom Wrapped Grid Attachments with Preview & Download */}
          {downloadableAttachments.length > 0 && (
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Paperclip className="w-3.5 h-3.5" />
                <span>
                  {downloadableAttachments.length}{" "}
                  {downloadableAttachments.length === 1 ? "Attachment" : "Attachments"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {downloadableAttachments.map((att) => {
                  const isImg = isPreviewableImage(att.contentType);
                  const inlineUrl = `/api/messages/${message.id}/attachments/${att.id}?inline=1`;
                  const downloadUrl = `/api/messages/${message.id}/attachments/${att.id}?download=1`;

                  return (
                    <div
                      key={att.id}
                      onClick={() => setPreviewAttachment(att)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setPreviewAttachment(att);
                        }
                      }}
                      className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] hover:bg-[var(--bg-surface-hover)] overflow-hidden transition-colors cursor-pointer flex flex-col"
                    >
                      {/* Thumbnail / Icon Preview */}
                      <div className="relative h-28 w-full bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-center overflow-hidden">
                        {isImg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={inlineUrl}
                            alt={att.filename}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1.5 text-[var(--text-muted)]">
                            {att.contentType === "application/pdf" ? (
                              <FileText className="w-7 h-7 text-red-500/80" />
                            ) : (
                              <File className="w-7 h-7" />
                            )}
                            <span className="font-mono text-[10px] uppercase">
                              {att.filename.split(".").pop() || "FILE"}
                            </span>
                          </div>
                        )}
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-black/25 flex items-center justify-center text-white text-xs font-medium gap-1.5">
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </span>
                      </div>

                      {/* Metadata & Download */}
                      <div className="px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {att.filename}
                          </p>
                          <p className="font-mono text-[10px] text-[var(--text-muted)]">
                            {formatBytes(att.size)}
                          </p>
                        </div>
                        <a
                          href={downloadUrl}
                          onClick={(e) => e.stopPropagation()}
                          title="Download attachment"
                          aria-label={`Download ${att.filename}`}
                          className="p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[#123D35] dark:text-[#00F5A0] shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Attachment Preview Modal */}
      {previewAttachment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewAttachment(null);
          }}
        >
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-app)] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {isPreviewableImage(previewAttachment.contentType) ? (
                  <ImageIcon className="w-4 h-4 text-[#123D35] dark:text-[#00F5A0] shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-[#123D35] dark:text-[#00F5A0] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {previewAttachment.filename}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    {previewAttachment.contentType} · {formatBytes(previewAttachment.size)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/api/messages/${message.id}/attachments/${previewAttachment.id}?download=1`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <CloseButton
                  size="sm"
                  aria-label="Close preview"
                  onClick={() => setPreviewAttachment(null)}
                />
              </div>
            </div>

            <div className="flex-1 min-h-[300px] overflow-auto bg-[var(--bg-app)] flex items-center justify-center p-4">
              {isPreviewableImage(previewAttachment.contentType) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/messages/${message.id}/attachments/${previewAttachment.id}?inline=1`}
                  alt={previewAttachment.filename}
                  className="max-w-full max-h-[72vh] object-contain rounded-lg"
                />
              ) : isPreviewableDoc(previewAttachment.contentType) ? (
                <iframe
                  title={previewAttachment.filename}
                  src={`/api/messages/${message.id}/attachments/${previewAttachment.id}?inline=1`}
                  className="w-full h-[70vh] rounded-lg border border-[var(--border-hairline)] bg-white"
                />
              ) : (
                <div className="text-center space-y-3 p-8">
                  <File className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Preview not available for this file type
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Click Download above to save {previewAttachment.filename}.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
