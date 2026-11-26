"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Menu,
  Search,
  RefreshCw,
  Star,
  Paperclip,
  Filter,
  Sun,
  Moon,
  Inbox,
  X,
  Plus,
} from "lucide-react";
import { Sidebar, type NavSelection } from "@/components/mail/Sidebar";
import { ReadingPane } from "@/components/mail/ReadingPane";
import {
  ComposerModal,
  buildReplyOrForwardInitial,
  type ComposerInitialState,
} from "@/components/mail/ComposerModal";
import { ThemeController, applyTheme, type ThemePreference } from "@/components/ThemeController";
import { SettingsModal, type SettingsTab } from "@/components/settings/SettingsModal";
import type {
  EmailAccountPublic,
  EmailFolder,
  EmailMessageDetail,
  EmailMessageMeta,
  UserPreferences,
} from "@/types/mail";

interface Props {
  initialUser: { id: number; email: string; name: string };
  initialPreferences: UserPreferences;
  defaultImapHost: string;
  defaultImapPort: number;
  defaultSmtpHost: string;
  defaultSmtpPort: number;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function MailWorkspace({
  initialUser,
  initialPreferences,
  defaultImapHost,
  defaultImapPort,
  defaultSmtpHost,
  defaultSmtpPort,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [prefs, setPrefs] = useState<UserPreferences>(initialPreferences);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");

  useEffect(() => {
    const s = searchParams.get("settings") as SettingsTab | null;
    if (s) {
      setSettingsTab(s);
      setSettingsOpen(true);
    }
  }, [searchParams]);

  const [accounts, setAccounts] = useState<EmailAccountPublic[]>([]);
  const [folders, setFolders] = useState<EmailFolder[]>([]);
  const [selection, setSelection] = useState<NavSelection>({ type: "view", view: "unified" });

  // Search & Filters
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterAccountId, setFilterAccountId] = useState<number | "">("");
  const [filterUnread, setFilterUnread] = useState(false);
  const [filterStarred, setFilterStarred] = useState(false);
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Messages
  const [messages, setMessages] = useState<EmailMessageMeta[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalMessages, setTotalMessages] = useState(0);

  // Selected message reading pane
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<EmailMessageDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Sync & Composer & Toast
  const [syncing, setSyncing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerInitial, setComposerInitial] = useState<ComposerInitialState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  const loadAccountsAndFolders = useCallback(async () => {
    const [accRes, fldRes] = await Promise.all([
      fetch("/api/accounts"),
      fetch("/api/folders"),
    ]);
    if (accRes.status === 401) {
      router.push("/login");
      return;
    }
    if (accRes.ok) {
      const d = await accRes.json();
      setAccounts(d.accounts || []);
    }
    if (fldRes.ok) {
      const d = await fldRes.json();
      setFolders(d.folders || []);
    }
  }, [router]);

  const loadMessages = useCallback(
    async (targetPage = 1, append = false) => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("limit", "40");
        if (selection.type === "folder") {
          params.set("view", "folder");
          params.set("folderId", String(selection.folderId));
          params.set("accountId", String(selection.accountId));
        } else {
          params.set("view", selection.view);
          if (filterAccountId) params.set("accountId", String(filterAccountId));
        }
        if (filterUnread) params.set("unread", "true");
        if (filterStarred) params.set("starred", "true");
        if (filterDateFrom) params.set("dateFrom", filterDateFrom);
        if (searchQuery) params.set("q", searchQuery);

        const res = await fetch(`/api/messages?${params.toString()}`);
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setMessages((prev) => (append ? [...prev, ...data.messages] : data.messages));
          setHasMore(Boolean(data.pagination?.hasMore));
          setTotalMessages(Number(data.pagination?.total || 0));
          setPage(targetPage);
        }
      } finally {
        setLoadingList(false);
      }
    },
    [selection, filterAccountId, filterUnread, filterStarred, filterDateFrom, searchQuery, router]
  );

  useEffect(() => {
    loadAccountsAndFolders();
  }, [loadAccountsAndFolders]);

  useEffect(() => {
    loadMessages(1, false);
  }, [loadMessages]);

  async function openMessage(msg: EmailMessageMeta, allowRemote = false) {
    setSelectedId(msg.id);
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const url = allowRemote
        ? `/api/messages/${msg.id}?allowRemote=true`
        : `/api/messages/${msg.id}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        setDetailError(data.error || "Failed to load message");
        setSelectedDetail(null);
        return;
      }
      setSelectedDetail(data.message);
      // Mark read locally in list
      if (!msg.isRead) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m))
        );
        loadAccountsAndFolders();
      }
    } catch {
      setDetailError("Network error while fetching message");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      if (res.ok) {
        await Promise.all([loadAccountsAndFolders(), loadMessages(1, false)]);
        showToast("Mailboxes synchronized");
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleStar(msg: EmailMessageMeta) {
    const next = !msg.isStarred;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, isStarred: next } : m)));
    if (selectedDetail?.id === msg.id) {
      setSelectedDetail({ ...selectedDetail, isStarred: next });
    }
    await fetch(`/api/messages/${msg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isStarred: next }),
    });
  }

  async function handleToggleRead(msg: EmailMessageDetail) {
    const next = !msg.isRead;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, isRead: next } : m)));
    setSelectedDetail({ ...msg, isRead: next });
    await fetch(`/api/messages/${msg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: next }),
    });
    loadAccountsAndFolders();
  }

  async function handleDelete(msg: EmailMessageDetail) {
    const res = await fetch(`/api/messages/${msg.id}`, { method: "DELETE" });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      setSelectedId(null);
      setSelectedDetail(null);
      showToast("Message deleted");
      loadAccountsAndFolders();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function toggleQuickTheme() {
    const next: ThemePreference = prefs.theme === "dark" ? "light" : "dark";
    setPrefs((p) => ({ ...p, theme: next }));
    applyTheme(next);
    fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: next }),
    }).catch(() => {});
  }

  const currentViewTitle =
    selection.type === "folder"
      ? `${selection.folderName}`
      : selection.view === "unified"
        ? "Unified Inbox"
        : selection.view === "starred"
          ? "Starred"
          : selection.view === "sent"
            ? "Sent"
            : selection.view === "drafts"
              ? "Drafts"
              : "All Mail";

  const densityPadding =
    prefs.density === "compact"
      ? "py-2"
      : prefs.density === "spacious"
        ? "py-4"
        : "py-3";

  return (
    <div className="h-full w-full flex overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      <ThemeController theme={prefs.theme} />

      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        selection={selection}
        accounts={accounts}
        folders={folders}
        userEmail={initialUser.email}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileNavOpen(false)}
        onSelect={(sel) => {
          setSelection(sel);
          setSelectedId(null);
          setSelectedDetail(null);
        }}
        onCompose={() => {
          setComposerInitial({ mode: "new" });
          setComposerOpen(true);
        }}
        onOpenSettings={(tab = "general") => {
          setSettingsTab(tab);
          setSettingsOpen(true);
        }}
        onLogout={handleLogout}
      />

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Search & Action Bar */}
        <header className="h-14 px-3 sm:px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput.trim());
              }}
              className="relative flex-1 max-w-md"
            >
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value) setSearchQuery("");
                }}
                placeholder="Search sender, recipient, subject, or content…"
                className="w-full pl-8 pr-8 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-hairline)] focus:border-[var(--brand-accent)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => setShowFilters((f) => !f)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                showFilters || filterUnread || filterStarred || filterAccountId || filterDateFrom
                  ? "border-[#123D35] dark:border-[#00F5A0] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]"
                  : "border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Filter</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-60"
              title="Synchronize mailboxes now"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{syncing ? "Syncing…" : "Sync"}</span>
            </button>

            <button
              type="button"
              onClick={toggleQuickTheme}
              className="p-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
              title="Toggle theme"
            >
              {prefs.theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Expandable Filter Strip */}
        {showFilters && (
          <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-app)] flex flex-wrap items-center gap-2.5 text-xs">
            {selection.type === "view" && (
              <select
                value={filterAccountId}
                onChange={(e) => setFilterAccountId(e.target.value ? Number(e.target.value) : "")}
                className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="">All accounts</option>
                {accounts
                  .filter((a) => a.isEnabled)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.emailAddress}
                    </option>
                  ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setFilterUnread((v) => !v)}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                filterUnread
                  ? "border-[#123D35] dark:border-[#00F5A0] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] font-medium"
                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              Unread only
            </button>

            <button
              type="button"
              onClick={() => setFilterStarred((v) => !v)}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                filterStarred
                  ? "border-[#123D35] dark:border-[#00F5A0] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] font-medium"
                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              Starred only
            </button>

            <input
              type="date"
              value={filterDateFrom}
              onChange={(e) => setFilterDateFrom(e.target.value)}
              className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-mono text-[11px]"
              title="From date"
            />

            {(filterAccountId || filterUnread || filterStarred || filterDateFrom) && (
              <button
                type="button"
                onClick={() => {
                  setFilterAccountId("");
                  setFilterUnread(false);
                  setFilterStarred(false);
                  setFilterDateFrom("");
                }}
                className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Split-Pane Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Message List Pane */}
          <div
            className={`${
              selectedId !== null ? "hidden lg:flex" : "flex"
            } w-full lg:w-[380px] xl:w-[420px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] h-full`}
          >
            {/* List Header */}
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between bg-[var(--bg-app)] shrink-0">
              <div className="min-w-0">
                <h2 className="font-heading font-bold text-sm text-[var(--text-primary)] truncate">
                  {currentViewTitle}
                </h2>
                {selection.type === "folder" && (
                  <p className="font-mono text-[10px] text-[var(--text-muted)] truncate">
                    {selection.accountEmail}
                  </p>
                )}
              </div>
              <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                {totalMessages} {totalMessages === 1 ? "msg" : "msgs"}
              </span>
            </div>

            {/* List Items */}
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
              {loadingList && messages.length === 0 ? (
                <div className="p-4 space-y-3">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="space-y-2 animate-pulse">
                      <div className="flex justify-between">
                        <div className="h-3 w-28 rounded bg-[var(--border-hairline)]" />
                        <div className="h-3 w-12 rounded bg-[var(--border-hairline)]" />
                      </div>
                      <div className="h-3.5 w-3/4 rounded bg-[var(--border-hairline)]" />
                      <div className="h-3 w-full rounded bg-[var(--border-hairline)]" />
                    </div>
                  ))}
                </div>
              ) : accounts.filter((a) => a.isEnabled).length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <div className="w-10 h-10 mx-auto rounded-full border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)]">
                    <Inbox className="w-5 h-5" />
                  </div>
                  <p className="font-heading font-semibold text-sm text-[var(--text-primary)]">
                    Connect your first mailbox
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Add your Namecheap email accounts in Settings to start synchronizing.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsTab("accounts");
                      setSettingsOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Email Account</span>
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="font-heading font-semibold text-sm text-[var(--text-primary)]">
                    No messages found
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {searchQuery
                      ? "Try adjusting your search query or filters."
                      : "Click Sync to fetch the latest messages from your mail server."}
                  </p>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const active = selectedId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        onClick={() => openMessage(msg)}
                        className={`px-4 ${densityPadding} cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--bg-surface-tinted)]"
                            : "hover:bg-[var(--bg-surface-hover)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {!msg.isRead && (
                              <span
                                className="w-2 h-2 rounded-full bg-[#123D35] dark:bg-[#00F5A0] shrink-0"
                                title="Unread"
                              />
                            )}
                            <span
                              className={`text-xs truncate ${
                                !msg.isRead
                                  ? "font-bold text-[var(--text-primary)]"
                                  : "font-medium text-[var(--text-secondary)]"
                              }`}
                            >
                              {msg.fromName || msg.fromAddress || "(Unknown)"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {msg.hasAttachments && (
                              <Paperclip className="w-3 h-3 text-[var(--text-muted)]" />
                            )}
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              {formatShortDate(msg.dateReceived)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-xs truncate ${
                              !msg.isRead
                                ? "font-semibold text-[var(--text-primary)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {msg.subject}
                          </p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleStar(msg);
                            }}
                            className={`shrink-0 p-0.5 rounded hover:bg-[var(--bg-app)] cursor-pointer ${
                              msg.isStarred ? "text-amber-500" : "text-[var(--text-muted)]"
                            }`}
                            aria-label="Toggle star"
                          >
                            <Star
                              className="w-3.5 h-3.5"
                              fill={msg.isStarred ? "currentColor" : "none"}
                            />
                          </button>
                        </div>

                        <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] line-clamp-1">
                          {msg.snippet || " "}
                        </p>

                        {selection.type === "view" && msg.accountEmail && (
                          <div className="mt-1.5">
                            <span className="inline-block px-1.5 py-0.5 rounded font-mono text-[9px] bg-[var(--bg-app)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                              {msg.accountEmail}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {hasMore && (
                    <div className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => loadMessages(page + 1, true)}
                        disabled={loadingList}
                        className="px-4 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                      >
                        {loadingList ? "Loading…" : "Load more"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Reading Pane */}
          <div className={`${selectedId === null ? "hidden lg:flex" : "flex"} flex-1 min-w-0 h-full`}>
            <ReadingPane
              message={selectedDetail}
              loading={loadingDetail}
              error={detailError}
              onBack={() => {
                setSelectedId(null);
                setSelectedDetail(null);
              }}
              onReply={(mode, msg) => {
                setComposerInitial(buildReplyOrForwardInitial(mode, msg));
                setComposerOpen(true);
              }}
              onToggleRead={handleToggleRead}
              onToggleStar={handleToggleStar}
              onDelete={handleDelete}
              onLoadRemoteImages={(id) => {
                const m = messages.find((item) => item.id === id);
                if (m) openMessage(m, true);
              }}
            />
          </div>
        </div>
      </div>

      {/* Composer Modal */}
      <ComposerModal
        open={composerOpen}
        accounts={accounts}
        defaultAccountId={prefs.defaultAccountId}
        defaultSignature={prefs.defaultSignature}
        initial={composerInitial}
        onClose={() => setComposerOpen(false)}
        onSent={(info) => {
          showToast(info);
          loadMessages(1, false);
        }}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        userEmail={initialUser.email}
        preferences={prefs}
        defaultImapHost={defaultImapHost}
        defaultImapPort={defaultImapPort}
        defaultSmtpHost={defaultSmtpHost}
        defaultSmtpPort={defaultSmtpPort}
        onClose={() => setSettingsOpen(false)}
        onPreferencesChange={(next) => setPrefs(next)}
        onAccountsChanged={() => {
          loadAccountsAndFolders();
          loadMessages(1, false);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B] text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
