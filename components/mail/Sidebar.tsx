"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Inbox,
  Star,
  Send,
  FileEdit,
  Mail,
  Settings,
  LogOut,
  Plus,
  ChevronDown,
  ChevronRight,
  Folder,
  Archive,
  Trash2,
  AlertOctagon,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { SettingsTab } from "@/components/settings/SettingsModal";
import type { EmailAccountPublic, EmailFolder, SpecialUseFolder } from "@/types/mail";

export type NavSelection =
  | { type: "view"; view: "unified" | "starred" | "sent" | "drafts" | "all" }
  | { type: "folder"; accountId: number; folderId: number; folderName: string; accountEmail: string };

interface Props {
  collapsed: boolean;
  mobileOpen: boolean;
  selection: NavSelection;
  accounts: EmailAccountPublic[];
  folders: EmailFolder[];
  userEmail: string;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelect: (sel: NavSelection) => void;
  onCompose: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onLogout: () => void;
}

function FolderIcon({ specialUse }: { specialUse: SpecialUseFolder }) {
  switch (specialUse) {
    case "inbox":
      return <Inbox className="w-3.5 h-3.5 shrink-0" />;
    case "sent":
      return <Send className="w-3.5 h-3.5 shrink-0" />;
    case "drafts":
      return <FileEdit className="w-3.5 h-3.5 shrink-0" />;
    case "archive":
      return <Archive className="w-3.5 h-3.5 shrink-0" />;
    case "junk":
      return <AlertOctagon className="w-3.5 h-3.5 shrink-0" />;
    case "trash":
      return <Trash2 className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <Folder className="w-3.5 h-3.5 shrink-0" />;
  }
}

export function Sidebar({
  collapsed,
  mobileOpen,
  selection,
  accounts,
  folders,
  userEmail,
  onToggleCollapse,
  onCloseMobile,
  onSelect,
  onCompose,
  onOpenSettings,
  onLogout,
}: Props) {
  const [expandedAccounts, setExpandedAccounts] = useState<Record<number, boolean>>({});

  const totalUnread = accounts
    .filter((a) => a.isEnabled)
    .reduce((sum, a) => sum + (a.unreadCount || 0), 0);

  function toggleAccount(id: number) {
    setExpandedAccounts((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }));
  }

  const navItems: Array<{
    id: "unified" | "starred" | "sent" | "drafts" | "all";
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: "unified",
      label: "Unified Inbox",
      icon: <Inbox className="w-4 h-4 shrink-0" />,
      badge: totalUnread > 0 ? totalUnread : undefined,
    },
    { id: "starred", label: "Starred", icon: <Star className="w-4 h-4 shrink-0" /> },
    { id: "sent", label: "Sent", icon: <Send className="w-4 h-4 shrink-0" /> },
    { id: "drafts", label: "Drafts", icon: <FileEdit className="w-4 h-4 shrink-0" /> },
    { id: "all", label: "All Mail", icon: <Mail className="w-4 h-4 shrink-0" /> },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-app)] border-r border-[var(--border-hairline)] select-none">
      {/* Brand Header */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--border-hairline)] shrink-0">
        <Link href="/" onClick={() => onSelect({ type: "view", view: "unified" })}>
          <BrandLogo compact={collapsed} />
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compose Button */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onCompose();
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold bg-[#123D35] hover:bg-[#0D2E28] text-white dark:bg-[#00F5A0] dark:hover:bg-[#00D68B] dark:text-[#080C0B] transition-colors cursor-pointer`}
          title="Compose new message"
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Compose</span>}
        </button>
      </div>

      {/* Scrollable Nav */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-5 pb-4">
        {/* Global Views */}
        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const active = selection.type === "view" && selection.view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect({ type: "view", view: item.id });
                  onCloseMobile();
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] font-semibold"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full font-mono text-[10px] bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Individual Mailboxes & Dynamic IMAP Folders */}
        {!collapsed && (
          <div className="space-y-2">
            <div className="px-2.5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                Mailboxes
              </span>
              <button
                type="button"
                onClick={() => {
                  onOpenSettings("accounts");
                  onCloseMobile();
                }}
                className="font-mono text-[10px] text-[#123D35] dark:text-[#00F5A0] hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>

            {accounts.filter((a) => a.isEnabled).length === 0 ? (
              <div className="px-2.5 py-3 rounded-lg border border-dashed border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                No mailboxes configured.{" "}
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings("accounts");
                    onCloseMobile();
                  }}
                  className="text-[#123D35] dark:text-[#00F5A0] underline cursor-pointer"
                >
                  Add account
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                {accounts
                  .filter((a) => a.isEnabled)
                  .map((acc) => {
                    const isOpen = expandedAccounts[acc.id] ?? true;
                    const accFolders = folders.filter((f) => f.accountId === acc.id);
                    const statusDot =
                      acc.lastSyncStatus === "error"
                        ? "bg-red-500"
                        : acc.lastSyncStatus === "syncing"
                          ? "bg-amber-400 animate-pulse"
                          : acc.lastSyncStatus === "ok"
                            ? "bg-[#00F5A0]"
                            : "bg-[var(--text-muted)]";

                    return (
                      <div key={acc.id} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => toggleAccount(acc.id)}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {isOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                            )}
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot}`} />
                            <span className="truncate font-medium">{acc.emailAddress}</span>
                          </span>
                        </button>

                        {isOpen && (
                          <div className="pl-4 space-y-0.5">
                            {accFolders.length === 0 ? (
                              <p className="px-2.5 py-1 text-[11px] text-[var(--text-muted)] italic">
                                Syncing folders…
                              </p>
                            ) : (
                              accFolders.map((folder) => {
                                const active =
                                  selection.type === "folder" && selection.folderId === folder.id;
                                return (
                                  <button
                                    key={folder.id}
                                    type="button"
                                    onClick={() => {
                                      onSelect({
                                        type: "folder",
                                        accountId: acc.id,
                                        folderId: folder.id,
                                        folderName: folder.name,
                                        accountEmail: acc.emailAddress,
                                      });
                                      onCloseMobile();
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                                      active
                                        ? "bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] font-semibold"
                                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <FolderIcon specialUse={folder.specialUse} />
                                      <span className="truncate">{folder.name}</span>
                                    </span>
                                    {folder.unreadMessages > 0 && (
                                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                        {folder.unreadMessages}
                                      </span>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Settings & Sign Out */}
      <div className="p-2.5 border-t border-[var(--border-hairline)] space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenSettings("general");
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Settings"
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </button>

        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          {!collapsed && (
            <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
              {userEmail}
            </span>
          )}
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-all duration-200 ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
}
