"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Send,
  Paperclip,
  Bold,
  Italic,
  Underline,
  List,
  Link2,
  Loader2,
  AlertCircle,
  Trash2,
  Check,
} from "lucide-react";
import { Select, SelectItem } from "@/components/base/select/select";
import type { EmailAccountPublic, EmailMessageDetail } from "@/types/mail";

export interface ComposerInitialState {
  mode: "new" | "reply" | "replyAll" | "forward";
  accountId?: number;
  to?: string;
  cc?: string;
  subject?: string;
  html?: string;
  inReplyTo?: string;
  references?: string;
  draftId?: number;
}

interface Props {
  open: boolean;
  accounts: EmailAccountPublic[];
  defaultAccountId: number | null;
  defaultSignature: string;
  initial: ComposerInitialState | null;
  onClose: () => void;
  onSent: (info: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildReplyOrForwardInitial(
  mode: "reply" | "replyAll" | "forward",
  msg: EmailMessageDetail
): ComposerInitialState {
  const dateStr = new Date(msg.dateReceived).toLocaleString();
  const senderLabel = msg.fromName ? `${msg.fromName} <${msg.fromAddress}>` : msg.fromAddress;
  const quotedBody = msg.htmlSanitized || `<pre>${msg.textBody || msg.snippet}</pre>`;
  const quoteBlock = `<br/><br/><div style="border-left:2px solid #8E9993;padding-left:12px;margin-left:4px;color:#606A65;">
    <p style="font-size:12px;margin:0 0 8px 0;">On ${dateStr}, ${senderLabel} wrote:</p>
    ${quotedBody}
  </div>`;

  if (mode === "forward") {
    const subj = msg.subject.toLowerCase().startsWith("fwd:")
      ? msg.subject
      : `Fwd: ${msg.subject}`;
    return {
      mode,
      accountId: msg.accountId,
      to: "",
      subject: subj,
      html: quoteBlock,
    };
  }

  const subj = msg.subject.toLowerCase().startsWith("re:") ? msg.subject : `Re: ${msg.subject}`;
  const to = msg.fromAddress;
  let cc = "";
  if (mode === "replyAll") {
    const others = [...msg.toAddresses, ...msg.ccAddresses]
      .map((a) => a.address)
      .filter((addr) => addr && addr.toLowerCase() !== msg.fromAddress.toLowerCase());
    cc = Array.from(new Set(others)).join(", ");
  }

  const refs = [msg.referencesHeader, msg.messageId].filter(Boolean).join(" ");

  return {
    mode,
    accountId: msg.accountId,
    to,
    cc,
    subject: subj,
    html: quoteBlock,
    inReplyTo: msg.messageId || undefined,
    references: refs || undefined,
  };
}

export function ComposerModal({
  open,
  accounts,
  defaultAccountId,
  defaultSignature,
  initial,
  onClose,
  onSent,
}: Props) {
  const enabledAccounts = accounts.filter((a) => a.isEnabled);
  const fallbackAccountId =
    initial?.accountId ||
    defaultAccountId ||
    enabledAccounts.find((a) => a.isDefault)?.id ||
    enabledAccounts[0]?.id ||
    0;

  const [accountId, setAccountId] = useState<number>(fallbackAccountId);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [draftId, setDraftId] = useState<number | undefined>(undefined);
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    setAccountId(
      initial?.accountId ||
        defaultAccountId ||
        enabledAccounts.find((a) => a.isDefault)?.id ||
        enabledAccounts[0]?.id ||
        0
    );
    setTo(initial?.to || "");
    setCc(initial?.cc || "");
    setBcc("");
    setShowCcBcc(Boolean(initial?.cc));
    setSubject(initial?.subject || "");
    setAttachments([]);
    setDraftId(initial?.draftId);
    setDraftStatus("idle");
    setError(null);

    requestAnimationFrame(() => {
      if (editorRef.current) {
        const sigHtml = defaultSignature
          ? `<br/><div style="color:#606A65;font-size:13px;border-top:1px solid #DDE4E0;padding-top:8px;margin-top:12px;">${defaultSignature.replace(/\n/g, "<br/>")}</div>`
          : "";
        editorRef.current.innerHTML = initial?.html
          ? `${sigHtml}${initial.html}`
          : `<p><br/></p>${sigHtml}`;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  function scheduleAutosave() {
    if (!accountId) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      const bodyHtml = editorRef.current?.innerHTML || "";
      const bodyText = editorRef.current?.innerText || "";
      if (!to && !subject && !bodyText.trim()) return;
      setDraftStatus("saving");
      try {
        const parseList = (s: string) =>
          s
            .split(/[,;\n]/)
            .map((v) => v.trim())
            .filter(Boolean)
            .map((address) => ({ address }));

        const res = await fetch("/api/drafts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: draftId,
            accountId,
            to: parseList(to),
            cc: parseList(cc),
            bcc: parseList(bcc),
            subject,
            bodyHtml,
            bodyText,
            inReplyTo: initial?.inReplyTo || null,
            referencesHeader: initial?.references || null,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.id) setDraftId(data.id);
          setDraftStatus("saved");
        }
      } catch {
        setDraftStatus("idle");
      }
    }, 2500);
  }

  function execCmd(cmd: string, value?: string) {
    document.execCommand(cmd, false, value);
    editorRef.current?.focus();
    scheduleAutosave();
  }

  function handleInsertLink() {
    const url = window.prompt("Enter URL (https://...)");
    if (url && /^https?:\/\//i.test(url)) {
      execCmd("createLink", url);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!accountId) {
      setError("Please configure and enable an email account first.");
      return;
    }
    if (!to.trim() && !cc.trim() && !bcc.trim()) {
      setError("Please enter at least one recipient.");
      return;
    }
    if (!subject.trim()) {
      setError("Please enter a subject.");
      return;
    }

    setSending(true);
    try {
      const form = new FormData();
      form.append("accountId", String(accountId));
      form.append("to", to);
      form.append("cc", cc);
      form.append("bcc", bcc);
      form.append("subject", subject);
      form.append("html", editorRef.current?.innerHTML || "");
      form.append("text", editorRef.current?.innerText || "");
      if (initial?.inReplyTo) form.append("inReplyTo", initial.inReplyTo);
      if (initial?.references) form.append("references", initial.references);
      if (draftId) form.append("draftId", String(draftId));
      for (const file of attachments) {
        form.append("attachments", file);
      }

      const res = await fetch("/api/send", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send message");
        return;
      }
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      onSent(`Message sent via ${enabledAccounts.find((a) => a.id === accountId)?.emailAddress || "SMTP"}`);
      onClose();
    } catch {
      setError("Network error while sending message");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl h-[94vh] sm:h-auto sm:max-h-[88vh] flex flex-col bg-[var(--bg-surface)] border border-[var(--border-hairline)] sm:rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-app)]">
          <div className="flex items-center gap-2.5">
            <h2 className="font-heading font-bold text-sm text-[var(--text-primary)]">
              {initial?.mode === "reply"
                ? "Reply"
                : initial?.mode === "replyAll"
                  ? "Reply All"
                  : initial?.mode === "forward"
                    ? "Forward Message"
                    : "New Message"}
            </h2>
            {draftStatus === "saving" && (
              <span className="font-mono text-[11px] text-[var(--text-muted)]">Saving draft…</span>
            )}
            {draftStatus === "saved" && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#123D35] dark:text-[#00F5A0]">
                <Check className="w-3 h-3" /> Draft saved
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            aria-label="Close composer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSend} className="flex-1 flex flex-col min-h-0">
          {error && (
            <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Envelope fields */}
          <div className="px-4 divide-y divide-[var(--border-hairline)] text-sm">
            <div className="flex items-center gap-3 py-2">
              <label className="w-14 shrink-0 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                From
              </label>
              <Select
                aria-label="From account"
                size="sm"
                className="flex-1 min-w-0"
                triggerClassName="border-0 bg-transparent shadow-none hover:bg-background-secondary-hover focus-visible:ring-0 focus-visible:ring-offset-0 px-1.5 py-1"
                selectedKey={enabledAccounts.length === 0 ? "0" : String(accountId)}
                onSelectionChange={(key) => {
                  if (key && key !== "0") {
                    setAccountId(Number(key));
                    scheduleAutosave();
                  }
                }}
              >
                {enabledAccounts.length === 0 && <SelectItem id="0">No enabled accounts</SelectItem>}
                {enabledAccounts.map((acc) => (
                  <SelectItem key={acc.id} id={String(acc.id)}>
                    {acc.displayName} &lt;{acc.emailAddress}&gt;
                  </SelectItem>
                ))}
              </Select>
            </div>

            <div className="flex items-center gap-3 py-2">
              <label className="w-14 shrink-0 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                To
              </label>
              <input
                type="text"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  scheduleAutosave();
                }}
                placeholder="recipient@example.com, ..."
                className="flex-1 border-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0"
              />
              {!showCcBcc && (
                <button
                  type="button"
                  onClick={() => setShowCcBcc(true)}
                  className="text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  CC / BCC
                </button>
              )}
            </div>

            {showCcBcc && (
              <>
                <div className="flex items-center gap-3 py-2">
                  <label className="w-14 shrink-0 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    CC
                  </label>
                  <input
                    type="text"
                    value={cc}
                    onChange={(e) => {
                      setCc(e.target.value);
                      scheduleAutosave();
                    }}
                    placeholder="cc@example.com"
                    className="flex-1 border-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0"
                  />
                </div>
                <div className="flex items-center gap-3 py-2">
                  <label className="w-14 shrink-0 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    BCC
                  </label>
                  <input
                    type="text"
                    value={bcc}
                    onChange={(e) => {
                      setBcc(e.target.value);
                      scheduleAutosave();
                    }}
                    placeholder="bcc@example.com"
                    className="flex-1 border-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0"
                  />
                </div>
              </>
            )}

            <div className="flex items-center gap-3 py-2">
              <label className="w-14 shrink-0 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  scheduleAutosave();
                }}
                placeholder="Subject"
                className="flex-1 border-0 bg-transparent text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0"
              />
            </div>
          </div>

          {/* Formatting toolbar */}
          <div className="flex items-center gap-1 px-4 py-1.5 border-y border-[var(--border-hairline)] bg-[var(--bg-app)]">
            <button
              type="button"
              onClick={() => execCmd("bold")}
              className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execCmd("italic")}
              className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execCmd("underline")}
              className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Underline"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execCmd("insertUnorderedList")}
              className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Bulleted list"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleInsertLink}
              className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Insert link"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Rich text body */}
          <div
            ref={editorRef}
            contentEditable
            onInput={scheduleAutosave}
            className="flex-1 min-h-[220px] max-h-[42vh] overflow-y-auto px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)] focus:outline-none"
          />

          {/* Attachments */}
          {attachments.length > 0 && (
            <div className="px-4 py-2 border-t border-[var(--border-hairline)] flex flex-wrap gap-2 bg-[var(--bg-app)]">
              {attachments.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                >
                  <Paperclip className="w-3 h-3 text-[var(--text-muted)]" />
                  <span className="truncate max-w-[160px] text-[var(--text-primary)]">
                    {file.name}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {formatBytes(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-app)]">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) {
                    setAttachments((prev) => [...prev, ...files]);
                  }
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Attach</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={sending || enabledAccounts.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#123D35] hover:bg-[#0D2E28] text-white dark:bg-[#00F5A0] dark:hover:bg-[#00D68B] dark:text-[#080C0B] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Message</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
