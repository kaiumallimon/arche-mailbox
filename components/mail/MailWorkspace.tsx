"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Menu,
  RefreshCw,
  Star,
  Paperclip,
  Filter,
  Inbox,
  Plus,
} from "lucide-react";
import { Sidebar, type NavSelection } from "@/components/mail/Sidebar";
import { ReadingPane } from "@/components/mail/ReadingPane";
import {
  ComposerModal,
  buildReplyOrForwardInitial,
  type ComposerInitialState,
} from "@/components/mail/ComposerModal";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DatePicker } from "@/components/base/date-picker/date-picker";
import { parseDate } from "@internationalized/date";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { toast as notify } from "@/components/base/toast/toast";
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

function formatShortDate(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }
  return d.toLocaleDateString([], { month: "numeric", day: "numeric", year: "2-digit" });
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
  const [now, setNow] = useState(() => new Date());
  const [prefs, setPrefs] = useState<UserPreferences>(initialPreferences);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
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

  // Sync & Composer
  const [syncing, setSyncing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerInitial, setComposerInitial] = useState<ComposerInitialState | null>(null);

  function showToast(msg: string, isError = false) {
    if (isError) notify.error(msg);
    else notify.success(msg);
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
    async (targetPage = 1, append = false, silent = false) => {
      if (!silent) setLoadingList(true);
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
        if (filterDateFrom) {
          const [y, m, d] = filterDateFrom.split("-").map(Number);
          if (y && m && d) {
            params.set("dateFrom", new Date(y, m - 1, d, 0, 0, 0, 0).toISOString());
          }
        }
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
        if (!silent) setLoadingList(false);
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

  const bgSyncInFlightRef = useRef(false);
  const runSilentSync = useCallback(async () => {
    if (bgSyncInFlightRef.current || syncing) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    bgSyncInFlightRef.current = true;
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: false }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const results = (data.results || []) as Array<{
        skipped?: boolean;
        reason?: string;
        syncedMessages?: number;
        foldersSynced?: number;
      }>;
      const hasUpdates = results.some(
        (r) => !r.skipped && ((r.syncedMessages || 0) > 0 || (r.foldersSynced || 0) > 0)
      );
      const hitCooldown = results.some((r) => r.skipped && r.reason === "Cooldown");
      if (hasUpdates || hitCooldown) {
        await Promise.all([loadAccountsAndFolders(), loadMessages(1, false, true)]);
      }
    } catch {
      // ignore transient background poll errors
    } finally {
      bgSyncInFlightRef.current = false;
    }
  }, [syncing, loadAccountsAndFolders, loadMessages]);

  useEffect(() => {
    void runSilentSync();
    const intervalId = window.setInterval(() => {
      void runSilentSync();
    }, 30_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void runSilentSync();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [runSilentSync]);

  const detailCacheRef = useRef<Map<number, EmailMessageDetail>>(new Map());
  const prefetchingIdsRef = useRef<Set<number>>(new Set());

  const prefetchMessage = useCallback((id: number) => {
    if (detailCacheRef.current.has(id) || prefetchingIdsRef.current.has(id)) return;
    prefetchingIdsRef.current.add(id);
    void fetch(`/api/messages/${id}?prefetch=true`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.message) {
          detailCacheRef.current.set(id, data.message);
        }
      })
      .catch(() => {})
      .finally(() => {
        prefetchingIdsRef.current.delete(id);
      });
  }, []);

  const openMessage = useCallback(async (msg: EmailMessageMeta, allowRemote = false) => {
    setSelectedId(msg.id);
    setDetailError(null);

    if (!allowRemote) {
      const cached = detailCacheRef.current.get(msg.id);
      if (cached) {
        setSelectedDetail(cached);
        setLoadingDetail(false);
        if (!msg.isRead) {
          setMessages((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m))
          );
          void fetch(`/api/messages/${msg.id}`).then(() => loadAccountsAndFolders());
        }
        return;
      }
    }

    setLoadingDetail(true);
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
      if (!allowRemote) {
        detailCacheRef.current.set(msg.id, data.message);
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
  }, [loadAccountsAndFolders]);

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
        const data = await res.json();
        await Promise.all([loadAccountsAndFolders(), loadMessages(1, false)]);
        const results = (data.results || []) as Array<{
          email?: string;
          ok?: boolean;
          syncedMessages?: number;
          error?: string;
        }>;
        const failed = results.find((r) => r.ok === false && r.error);
        if (failed) {
          showToast(`Sync error (${failed.email}): ${failed.error}`, true);
        } else {
          const total = results.reduce((s, r) => s + (r.syncedMessages || 0), 0);
          showToast(
            total > 0
              ? `Synced ${total} new ${total === 1 ? "message" : "messages"}`
              : "Mailboxes up to date"
          );
        }
      } else {
        showToast("Sync request failed", true);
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
    <div className="h-full w-full flex overflow-hidden bg-background-secondary-default text-text-primary">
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
        <header className="h-14 px-2.5 sm:px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-chrome)] flex items-center justify-between gap-2 sm:gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden shrink-0 size-8 flex items-center justify-center rounded-lg text-text-secondary hover:bg-background-secondary-hover cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex-1 min-w-0 max-w-md">
              <SearchField
                aria-label="Search messages"
                placeholder="Search mail…"
                size="small"
                shape="rounded"
                fieldClassName="[&_input]:!text-xs min-w-0"
                value={searchInput}
                onChange={(val) => {
                  setSearchInput(val);
                  if (!val) setSearchQuery("");
                }}
                onSubmit={(val) => setSearchQuery(val.trim())}
                onClear={() => {
                  setSearchInput("");
                  setSearchQuery("");
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((f) => !f)}
              aria-label="Toggle filters"
              className={`shrink-0 inline-flex items-center justify-center gap-1.5 size-8 sm:w-auto sm:px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                showFilters || filterUnread || filterStarred || filterAccountId || filterDateFrom
                  ? "border-accent-500 bg-background-secondary-default text-accent-500"
                  : "border-[var(--border-hairline)] text-text-secondary hover:bg-background-secondary-hover"
              }`}
            >
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Filter</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="small"
              disabled={syncing}
              onClick={handleSync}
              title="Synchronize mailboxes now"
              className="size-8 p-0 sm:w-auto sm:px-2.5 rounded-lg text-xs justify-center"
            >
              <span className="inline-flex items-center justify-center gap-1.5">
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">{syncing ? "Syncing…" : "Sync"}</span>
              </span>
            </Button>
          </div>
        </header>

        {/* Expandable Filter Strip */}
        {showFilters && (
          <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-app)] flex flex-wrap items-center gap-2.5 text-xs">
            {selection.type === "view" && (
              <Select
                aria-label="Filter by account"
                size="sm"
                selectedKey={filterAccountId ? String(filterAccountId) : "all"}
                onSelectionChange={(key) =>
                  setFilterAccountId(key && key !== "all" ? Number(key) : "")
                }
              >
                <SelectItem id="all">All accounts</SelectItem>
                {accounts
                  .filter((a) => a.isEnabled)
                  .map((a) => (
                    <SelectItem key={a.id} id={String(a.id)}>
                      {a.emailAddress}
                    </SelectItem>
                  ))}
              </Select>
            )}

            <button
              type="button"
              onClick={() => setFilterUnread((v) => !v)}
              className={`px-2.5 py-1 rounded-2lg border shadow-xs text-body-2-medium cursor-pointer transition-colors ${
                filterUnread
                  ? "border-[#123D35] dark:border-[#00F5A0] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]"
                  : "border-border-button-default bg-background-primary-default text-[var(--text-secondary)] hover:bg-background-secondary-hover"
              }`}
            >
              Unread only
            </button>

            <button
              type="button"
              onClick={() => setFilterStarred((v) => !v)}
              className={`px-2.5 py-1 rounded-2lg border shadow-xs text-body-2-medium cursor-pointer transition-colors ${
                filterStarred
                  ? "border-[#123D35] dark:border-[#00F5A0] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]"
                  : "border-border-button-default bg-background-primary-default text-[var(--text-secondary)] hover:bg-background-secondary-hover"
              }`}
            >
              Starred only
            </button>

            <DatePicker
              aria-label="From date"
              size="sm"
              placeholder="From date"
              value={filterDateFrom ? parseDate(filterDateFrom) : null}
              onChange={(val) => setFilterDateFrom(val ? val.toString() : "")}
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
            } w-full lg:w-[380px] xl:w-[420px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-chrome)] h-full`}
          >
            {/* List Header */}
            <div className="h-11 px-4 border-b border-[var(--border-hairline)] flex items-center justify-between bg-[var(--bg-chrome)] shrink-0">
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
            <div className="flex-1 overflow-y-auto">
              {loadingList && messages.length === 0 ? (
                <div className="p-4 space-y-4">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="space-y-2">
                      <div className="flex justify-between">
                        <Skeleton className="h-3 w-28 rounded" />
                        <Skeleton className="h-3 w-12 rounded" />
                      </div>
                      <Skeleton className="h-3.5 w-3/4 rounded" />
                      <Skeleton className="h-3 w-full rounded" />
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
                        onMouseEnter={() => prefetchMessage(msg.id)}
                        className={`px-4 ${densityPadding} border-b border-[var(--border-hairline)] cursor-pointer transition-colors ${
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
                              {formatShortDate(msg.dateReceived, now)}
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
    </div>
  );
}
