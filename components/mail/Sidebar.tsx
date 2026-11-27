"use client";

import React, { useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import {
  RiAddLine,
  RiArchiveLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiArrowUpSLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDraftLine,
  RiFolderLine,
  RiInboxLine,
  RiLogoutBoxRLine,
  RiMailLine,
  RiPaletteLine,
  RiRefreshLine,
  RiSendPlaneLine,
  RiSettings4Line,
  RiShieldKeyholeLine,
  RiSideBarFill,
  RiSpam2Line,
  RiStarLine,
} from "@remixicon/react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle, useThemeMode } from "@/components/application/theme/theme-toggle";
import { Counter } from "@/components/base/badges/counter";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Divider } from "@/components/base/divider/divider";
import {
  Dropdown,
  DropdownDivider,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from "@/components/base/dropdown/dropdown";
import { cx } from "@/utils/cx";
import { GradientASCII } from "@/components/ui/GradientASCII";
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

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

function Collapsible({
  collapsed,
  children,
  className,
}: {
  collapsed: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "flex min-w-0 items-center overflow-hidden transition-[max-width,opacity,filter] duration-300 ease-in-out",
        collapsed ? "max-w-0 opacity-0 blur-[3px]" : "max-w-full opacity-100 blur-0",
        className
      )}
    >
      {children}
    </span>
  );
}

function FolderIcon({ specialUse }: { specialUse: SpecialUseFolder }) {
  switch (specialUse) {
    case "inbox":
      return <RiInboxLine className="size-3.5 shrink-0" aria-hidden />;
    case "sent":
      return <RiSendPlaneLine className="size-3.5 shrink-0" aria-hidden />;
    case "drafts":
      return <RiDraftLine className="size-3.5 shrink-0" aria-hidden />;
    case "archive":
      return <RiArchiveLine className="size-3.5 shrink-0" aria-hidden />;
    case "junk":
      return <RiSpam2Line className="size-3.5 shrink-0" aria-hidden />;
    case "trash":
      return <RiDeleteBinLine className="size-3.5 shrink-0" aria-hidden />;
    default:
      return <RiFolderLine className="size-3.5 shrink-0" aria-hidden />;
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [scrolledTop, setScrolledTop] = useState(false);
  const theme = useThemeMode();
  const isDark = theme === "dark";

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
    icon: IconComponent;
    badge?: number;
  }> = [
    {
      id: "unified",
      label: "Unified Inbox",
      icon: RiInboxLine,
      badge: totalUnread > 0 ? totalUnread : undefined,
    },
    { id: "starred", label: "Starred", icon: RiStarLine },
    { id: "sent", label: "Sent", icon: RiSendPlaneLine },
    { id: "drafts", label: "Drafts", icon: RiDraftLine },
    { id: "all", label: "All Mail", icon: RiMailLine },
  ];

  const darkColors = ["#00F5A0", "#00D68B", "#0B2924", "#080C0B"];
  const lightColors = ["#00F5A0", "#00D68B", "#059669", "#064E3B"];

  const sidebarContent = (
    <div
      className={cx(
        "relative overflow-hidden flex h-full flex-col justify-between select-none",
        "border-r border-[var(--border-hairline)] transition-[width,background-color] duration-300 ease-in-out",
        isDark ? "bg-[#080C0B] text-white" : "bg-[#F4F7F5] text-text-primary",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Arche Hero / Login GradientASCII Background (Dark: arche-technologies hero, Light: arche-admin-panel login) */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <GradientASCII
          key={isDark ? "dark-ascii" : "light-ascii"}
          colors={isDark ? darkColors : lightColors}
          shape="horizon"
          characters=" ·:;+*·"
          cellSize={20}
          density={isDark ? 0.34 : 0.42}
          glyphOpacity={isDark ? 0.22 : 0.48}
          glow={isDark ? 0.45 : 0.65}
          depthOfField={0}
          flicker={0.12}
          softness={isDark ? 0.65 : 0.55}
          scale={1}
          flow={0.4}
          speed={0.45}
          gradientOpacity={isDark ? 0.55 : 0.78}
          grain={0.04}
          variation={0}
          mouseInteraction={false}
          clickEffect="none"
          intro={true}
          lightMode={!isDark}
          className="w-full h-full"
        />
      </div>
      <div
        className={cx(
          "pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500",
          isDark
            ? "bg-[radial-gradient(ellipse_at_center,rgba(8,12,11,0.35)_0%,rgba(8,12,11,0.78)_70%,#080C0B_100%)]"
            : "bg-[radial-gradient(ellipse_at_center,rgba(244,247,245,0.22)_0%,rgba(244,247,245,0.52)_55%,rgba(244,247,245,0.84)_100%)]"
        )}
        aria-hidden="true"
      />
      <div
        className={cx(
          "pointer-events-none absolute inset-x-0 bottom-0 z-[1] transition-opacity duration-500",
          isDark
            ? "h-32 bg-gradient-to-t from-[#080C0B] to-transparent"
            : "h-28 bg-gradient-to-t from-[#F4F7F5]/80 to-transparent"
        )}
        aria-hidden="true"
      />

      {/* Brand Header */}
      <div
        className={cx(
          "relative z-10 h-14 px-5 flex items-center border-b border-[var(--border-hairline)] shrink-0",
          collapsed ? "justify-center px-0" : "justify-between"
        )}
      >
        <Link
          href="/"
          onClick={() => onSelect({ type: "view", view: "unified" })}
          className="flex items-center min-w-0"
        >
          <BrandLogo compact={collapsed} variant="sidebar" />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Close navigation"
        >
          <RiCloseLine className="size-4" aria-hidden />
        </button>
      </div>

      {/* Compose Button */}
      <div className={cx("relative z-10 shrink-0", collapsed ? "py-3 flex justify-center" : "p-3")}>
        <button
          type="button"
          onClick={() => {
            onCompose();
            onCloseMobile();
          }}
          title="Compose new message"
          className={cx(
            "flex items-center justify-center rounded-lg text-xs font-semibold bg-[#123D35] hover:bg-[#0D2E28] text-white dark:bg-[#00F5A0] dark:hover:bg-[#00D68B] dark:text-[#080C0B] transition-colors cursor-pointer",
            collapsed ? "size-9 p-0" : "w-full gap-2 py-2.5 px-3"
          )}
        >
          <RiAddLine className="size-4 shrink-0" aria-hidden />
          {!collapsed && <span>Compose</span>}
        </button>
      </div>

      {/* Scrollable Navigation + Dynamic Mailboxes */}
      <div
        onScroll={(e) => setScrolledTop(e.currentTarget.scrollTop > 2)}
        style={{
          maskImage: scrolledTop
            ? "linear-gradient(to bottom, transparent 0%, black 28px, black calc(100% - 32px), transparent 100%)"
            : "linear-gradient(to bottom, black 0%, black calc(100% - 32px), transparent 100%)",
          WebkitMaskImage: scrolledTop
            ? "linear-gradient(to bottom, transparent 0%, black 28px, black calc(100% - 32px), transparent 100%)"
            : "linear-gradient(to bottom, black 0%, black calc(100% - 32px), transparent 100%)",
        }}
        className={cx(
          "relative z-10 flex-1 overflow-y-auto scrollbar-slim space-y-5 pb-8 min-h-0",
          collapsed ? "px-0" : "px-2.5"
        )}
      >
        <nav className={cx("space-y-1", collapsed && "flex flex-col items-center")}>
          {navItems.map((item) => {
            const Icon = item.icon;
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
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex items-center rounded-lg text-xs font-medium transition-colors cursor-pointer",
                  collapsed
                    ? "size-9 justify-center p-0"
                    : "w-full justify-between gap-2.5 px-2.5 py-2",
                  active
                    ? "bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] font-semibold"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                )}
              >
                {collapsed ? (
                  <Icon className="size-4 shrink-0" aria-hidden />
                ) : (
                  <>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="size-4 shrink-0" aria-hidden />
                      <Collapsible collapsed={collapsed}>
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </Collapsible>
                    </span>
                    {item.badge !== undefined && (
                      <Collapsible collapsed={collapsed} className="shrink-0">
                        <span className="px-1.5 py-0.5 rounded-full font-mono text-[10px] bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B]">
                          {item.badge}
                        </span>
                      </Collapsible>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Individual Mailboxes */}
        {!collapsed && (
          <div className="space-y-2">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Mailboxes
              </span>
              <button
                type="button"
                onClick={() => {
                  onOpenSettings("accounts");
                  onCloseMobile();
                }}
                className="text-[11px] font-medium text-[#123D35] dark:text-[#00F5A0] hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>

            {accounts.filter((a) => a.isEnabled).length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 p-3 space-y-2.5">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    No mailboxes connected
                  </p>
                  <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                    Add your IMAP &amp; SMTP accounts to start syncing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings("accounts");
                    onCloseMobile();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <RiAddLine className="size-3.5 text-[#123D35] dark:text-[#00F5A0]" aria-hidden />
                  <span>Add mailbox</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {accounts
                  .filter((a) => a.isEnabled)
                  .map((acc) => {
                    const isOpen = expandedAccounts[acc.id] ?? true;
                    const accFolders = folders.filter((f) => f.accountId === acc.id);
                    const dotColor =
                      acc.lastSyncStatus === "error"
                        ? "yellow"
                        : "green";

                    return (
                      <div key={acc.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => toggleAccount(acc.id)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <StatusDot color={dotColor} />
                            <span className="truncate font-medium">{acc.emailAddress}</span>
                          </span>
                          {isOpen ? (
                            <RiArrowDownSLine className="size-3.5 shrink-0 text-[var(--text-muted)]" />
                          ) : (
                            <RiArrowRightSLine className="size-3.5 shrink-0 text-[var(--text-muted)]" />
                          )}
                        </button>

                        {isOpen && (
                          <div className="ms-3.5 ps-2.5 border-s border-[var(--border-hairline)] space-y-0.5">
                            {accFolders.length === 0 ? (
                              <p className="px-2.5 py-1 text-[11px] text-[var(--text-muted)]">
                                {acc.lastSyncStatus === "error"
                                  ? "Sync failed"
                                  : acc.lastSyncStatus === "idle"
                                    ? "Not synced yet"
                                    : "No folders"}
                              </p>
                            ) : (
                              accFolders.map((folder) => {
                                const active =
                                  selection.type === "folder" && selection.folderId === folder.id;
                                const displayName =
                                  folder.name.toUpperCase() === "INBOX"
                                    ? "Inbox"
                                    : folder.name === folder.name.toLowerCase()
                                      ? folder.name.charAt(0).toUpperCase() + folder.name.slice(1)
                                      : folder.name;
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
                                    className={cx(
                                      "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer",
                                      active
                                        ? "bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] font-semibold"
                                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                                    )}
                                  >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                      <FolderIcon specialUse={folder.specialUse} />
                                      <span className="truncate">{displayName}</span>
                                    </span>
                                    {folder.unreadMessages > 0 && (
                                      <Counter color="neutral">{folder.unreadMessages}</Counter>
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

      {/* Bottom: BoardUI ThemeToggle + Collapse/Expand + Account Card & Popover Menu */}
      <div
        className={cx(
          "relative z-10 space-y-1.5 shrink-0",
          collapsed ? "px-0 py-2.5 flex flex-col items-center" : "p-2.5"
        )}
      >
        {/* BoardUI Theme Switcher inside Sidebar */}
        {collapsed ? (
          <div className="pt-1 flex justify-center">
            <ThemeToggle collapsed />
          </div>
        ) : (
          <div className="pt-1 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg">
            <span className="flex items-center gap-2.5 min-w-0">
              <RiPaletteLine className="size-4 shrink-0 text-[var(--text-secondary)]" aria-hidden />
              <span className="text-xs font-medium text-[var(--text-secondary)]">Theme</span>
            </span>
            <ThemeToggle appearance="sidebar-segmented" size="small" />
          </div>
        )}

        {/* Collapse / Expand Sidebar Toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cx(
            "hidden lg:flex items-center rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer",
            collapsed ? "size-9 justify-center p-0" : "w-full gap-2.5 px-2.5 py-2"
          )}
        >
          <RiSideBarFill className="size-4 shrink-0" aria-hidden />
          {!collapsed && <span>Collapse sidebar</span>}
        </button>

        {/* BoardUI-inspired Account Footer Card + Popover Context Menu */}
        <Dropdown isOpen={accountMenuOpen} onOpenChange={setAccountMenuOpen}>
          <DropdownTrigger
            aria-label="Workspace menu"
            className={cx(
              "flex items-center transition-colors cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
              collapsed
                ? "size-9 justify-center rounded-lg p-0 hover:opacity-90"
                : "w-full justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-body)]/70 dark:bg-white/[0.03] hover:bg-[var(--bg-surface-hover)] px-2.5 py-2"
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-7 rounded-full bg-[#123D35] dark:bg-[#00F5A0] text-white dark:text-[#080C0B] flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 96 96"
                  className="size-3.5"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M8 72h16v16H8z M8 8h80v80H40V72h32V24H24v32H8z"
                  />
                </svg>
              </div>
              {!collapsed && (
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    Arche Mailbox
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {userEmail}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <span className="text-[var(--text-muted)] shrink-0 flex items-center justify-center">
                {accountMenuOpen ? (
                  <RiArrowUpSLine className="size-3.5" aria-hidden />
                ) : (
                  <RiArrowDownSLine className="size-3.5" aria-hidden />
                )}
              </span>
            )}
          </DropdownTrigger>

          <DropdownPopover aria-label="Workspace menu" placement="top start" variant="compact">
            {/* Popover Header */}
            <div className="flex items-center gap-2.5 px-2 py-2">
              <div className="w-8 h-8 rounded-full bg-[#123D35] dark:bg-[#00F5A0] text-white dark:text-[#080C0B] flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 96 96"
                  className="w-4 h-4"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M8 72h16v16H8z M8 8h80v80H40V72h32V24H24v32H8z"
                  />
                </svg>
              </div>
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-semibold text-text-primary truncate">
                  Arche Mailbox
                </p>
                <p className="text-[11px] text-text-tertiary truncate">
                  {userEmail}
                </p>
              </div>
            </div>

            <DropdownDivider />

            <DropdownGroup label="Workspace">
              <DropdownItem
                onSelect={() => {
                  setAccountMenuOpen(false);
                  onSelect({ type: "view", view: "unified" });
                  onCloseMobile();
                }}
                className="justify-between text-xs font-medium"
              >
                <span className="flex items-center gap-2">
                  <RiInboxLine className="size-3.5 text-foreground-icon-secondary" aria-hidden />
                  <span>Unified Inbox</span>
                </span>
                {totalUnread > 0 && <Counter color="neutral">{totalUnread}</Counter>}
              </DropdownItem>
              <DropdownItem
                onSelect={() => {
                  setAccountMenuOpen(false);
                  onOpenSettings("accounts");
                  onCloseMobile();
                }}
                className="text-xs font-medium"
              >
                <RiMailLine className="size-3.5 text-foreground-icon-secondary" aria-hidden />
                <span>Email Accounts</span>
              </DropdownItem>
              <DropdownItem
                onSelect={() => {
                  setAccountMenuOpen(false);
                  onOpenSettings("sync");
                  onCloseMobile();
                }}
                className="text-xs font-medium"
              >
                <RiRefreshLine className="size-3.5 text-foreground-icon-secondary" aria-hidden />
                <span>Synchronization</span>
              </DropdownItem>
            </DropdownGroup>

            <DropdownDivider />

            <DropdownGroup label="Preferences">
              <DropdownItem
                onSelect={() => {
                  setAccountMenuOpen(false);
                  onOpenSettings("general");
                  onCloseMobile();
                }}
                className="text-xs font-medium"
              >
                <RiSettings4Line className="size-3.5 text-foreground-icon-secondary" aria-hidden />
                <span>Settings</span>
              </DropdownItem>
              <DropdownItem
                onSelect={() => {
                  setAccountMenuOpen(false);
                  onOpenSettings("appearance");
                  onCloseMobile();
                }}
                className="text-xs font-medium"
              >
                <RiPaletteLine className="size-3.5 text-foreground-icon-secondary" aria-hidden />
                <span>Appearance</span>
              </DropdownItem>
              <DropdownItem
                onSelect={() => {
                  setAccountMenuOpen(false);
                  onOpenSettings("security");
                  onCloseMobile();
                }}
                className="text-xs font-medium"
              >
                <RiShieldKeyholeLine className="size-3.5 text-foreground-icon-secondary" aria-hidden />
                <span>Security</span>
              </DropdownItem>
            </DropdownGroup>

            <DropdownDivider />

            <DropdownItem
              onSelect={() => {
                setAccountMenuOpen(false);
                onLogout();
              }}
              className="text-xs font-medium text-text-secondary hover:text-red-500"
            >
              <RiLogoutBoxRLine className="size-3.5" aria-hidden />
              <span>Sign out</span>
            </DropdownItem>

            <div className="flex items-center justify-between px-2 pt-2 pb-1 text-[11px] text-text-tertiary">
              <span>Arche Technologies</span>
              <span>v1.0.0</span>
            </div>
          </DropdownPopover>
        </Dropdown>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Single Responsive Sidebar (Desktop Flush + Mobile Sheet) */}
      <aside
        className={cx(
          "shrink-0 h-full",
          mobileOpen
            ? "fixed inset-y-0 start-0 z-40 flex shadow-2xl lg:static lg:shadow-none"
            : "hidden lg:block"
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
