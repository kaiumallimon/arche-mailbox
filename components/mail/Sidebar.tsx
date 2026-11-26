"use client";

import React, { useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import {
  RiAddLine,
  RiArchiveLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiDraftLine,
  RiFolderLine,
  RiInboxLine,
  RiLogoutBoxRLine,
  RiMailLine,
  RiSendPlaneLine,
  RiSettings4Line,
  RiSideBarFill,
  RiSpam2Line,
  RiStarLine,
} from "@remixicon/react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Counter } from "@/components/base/badges/counter";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Button } from "@/components/base/buttons/button";
import { Divider } from "@/components/base/divider/divider";
import { cx } from "@/utils/cx";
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
      return <RiInboxLine className="size-4 shrink-0" aria-hidden />;
    case "sent":
      return <RiSendPlaneLine className="size-4 shrink-0" aria-hidden />;
    case "drafts":
      return <RiDraftLine className="size-4 shrink-0" aria-hidden />;
    case "archive":
      return <RiArchiveLine className="size-4 shrink-0" aria-hidden />;
    case "junk":
      return <RiSpam2Line className="size-4 shrink-0" aria-hidden />;
    case "trash":
      return <RiDeleteBinLine className="size-4 shrink-0" aria-hidden />;
    default:
      return <RiFolderLine className="size-4 shrink-0" aria-hidden />;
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

  const sidebarContent = (
    <div
      className={cx(
        "flex h-full flex-col justify-between select-none",
        "rounded-none lg:rounded-3xl border-r lg:border border-sidebar-border",
        "bg-background-secondary-default p-3 shadow-sidebar-elevation",
        "transition-[width] duration-300 ease-in-out",
        collapsed ? "w-[60px]" : "w-[260px]"
      )}
    >
      {/* Top: Brand + Collapse + Compose */}
      <div className="flex flex-col gap-3 min-h-0 flex-1">
        <div
          className={cx(
            "flex items-center justify-between px-1 pt-0.5 shrink-0",
            collapsed && "flex-col gap-2 px-0"
          )}
        >
          <Link
            href="/"
            onClick={() => onSelect({ type: "view", view: "unified" })}
            className="flex items-center min-w-0"
          >
            <BrandLogo compact={collapsed} />
          </Link>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex size-8 items-center justify-center rounded-2lg text-foreground-icon-secondary hover:bg-background-secondary-hover hover:text-foreground-icon-primary transition-colors cursor-pointer"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <RiSideBarFill className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden size-8 inline-flex items-center justify-center rounded-2lg text-foreground-icon-secondary hover:bg-background-secondary-hover cursor-pointer"
            aria-label="Close navigation"
          >
            <RiCloseLine className="size-5" aria-hidden />
          </button>
        </div>

        {/* Compose CTA using BoardUI Button */}
        <div className="shrink-0">
          {collapsed ? (
            <Button
              variant="primary"
              size="medium"
              iconOnly
              leadingIcon={RiAddLine}
              aria-label="Compose"
              title="Compose new message"
              onClick={() => {
                onCompose();
                onCloseMobile();
              }}
              className="w-9"
            />
          ) : (
            <Button
              variant="primary"
              size="medium"
              leadingIcon={RiAddLine}
              onClick={() => {
                onCompose();
                onCloseMobile();
              }}
              className="w-full"
            >
              Compose
            </Button>
          )}
        </div>

        {/* Scrollable Navigation + Dynamic Mailboxes */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
          <nav className="flex flex-col gap-0.5">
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
                    "flex items-center justify-between overflow-hidden rounded-2lg p-2 cursor-pointer",
                    "transition-[width,background-color] duration-200 ease-in-out",
                    collapsed ? "w-9" : "w-full",
                    active
                      ? "bg-linear-to-b from-accent-500 to-accent-600 shadow-nav-selected"
                      : "hover:bg-background-secondary-hover"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon
                      className={cx(
                        "size-5 shrink-0",
                        active ? "text-white" : "text-foreground-icon-secondary"
                      )}
                      aria-hidden
                    />
                    <Collapsible collapsed={collapsed}>
                      <span
                        className={cx(
                          "whitespace-nowrap text-body-medium",
                          active ? "text-white" : "text-text-secondary"
                        )}
                      >
                        {item.label}
                      </span>
                    </Collapsible>
                  </span>
                  {item.badge !== undefined && (
                    <Collapsible collapsed={collapsed} className="shrink-0">
                      <Counter color={active ? "primary" : "neutral"}>{item.badge}</Counter>
                    </Collapsible>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Individual Mailboxes */}
          {!collapsed && (
            <div className="space-y-2 pt-1">
              <div className="px-2 flex items-center justify-between">
                <span className="text-caption-2-medium uppercase tracking-wider text-text-tertiary">
                  Mailboxes
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings("accounts");
                    onCloseMobile();
                  }}
                  className="text-caption-1-medium text-accent-500 hover:underline cursor-pointer"
                >
                  Manage
                </button>
              </div>

              {accounts.filter((a) => a.isEnabled).length === 0 ? (
                <div className="px-2.5 py-3 rounded-2lg border border-dashed border-separator-border text-caption-1-regular text-text-tertiary">
                  No mailboxes configured.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSettings("accounts");
                      onCloseMobile();
                    }}
                    className="text-accent-500 underline cursor-pointer"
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
                      const dotColor =
                        acc.lastSyncStatus === "error"
                          ? "yellow"
                          : acc.lastSyncStatus === "syncing"
                            ? "indigo"
                            : acc.lastSyncStatus === "ok"
                              ? "green"
                              : "indigo";

                      return (
                        <div key={acc.id} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => toggleAccount(acc.id)}
                            className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-2lg text-caption-1-medium text-text-primary hover:bg-background-secondary-hover cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              {isOpen ? (
                                <RiArrowDownSLine className="size-4 shrink-0 text-text-tertiary" />
                              ) : (
                                <RiArrowRightSLine className="size-4 shrink-0 text-text-tertiary" />
                              )}
                              <StatusDot color={dotColor} />
                              <span className="truncate">{acc.emailAddress}</span>
                            </span>
                          </button>

                          {isOpen && (
                            <div className="pl-4 space-y-0.5">
                              {accFolders.length === 0 ? (
                                <p className="px-2 py-1 text-caption-2-regular text-text-tertiary italic">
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
                                      className={cx(
                                        "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-caption-1-medium transition-colors cursor-pointer",
                                        active
                                          ? "bg-background-primary-default text-text-primary shadow-2xs"
                                          : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
                                      )}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <FolderIcon specialUse={folder.specialUse} />
                                        <span className="truncate">{folder.name}</span>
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
      </div>

      {/* Bottom: BoardUI ThemeToggle + Settings + User */}
      <div className="flex flex-col gap-1 pt-2 shrink-0">
        <Divider />

        {/* BoardUI Theme Switcher inside Sidebar */}
        <ThemeToggle appearance="sidebar" collapsed={collapsed} />

        {/* Settings */}
        <button
          type="button"
          onClick={() => {
            onOpenSettings("general");
            onCloseMobile();
          }}
          title={collapsed ? "Settings" : undefined}
          className={cx(
            "flex items-center gap-2 overflow-hidden rounded-2lg p-2 cursor-pointer",
            "hover:bg-background-secondary-hover transition-colors",
            collapsed ? "w-9" : "w-full"
          )}
        >
          <RiSettings4Line className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
          <Collapsible collapsed={collapsed}>
            <span className="whitespace-nowrap text-body-medium text-text-secondary">
              Settings
            </span>
          </Collapsible>
        </button>

        {/* User & Sign out */}
        <div
          className={cx(
            "flex items-center justify-between gap-2 px-2 py-1.5 rounded-2lg",
            collapsed && "justify-center px-0"
          )}
        >
          {!collapsed && (
            <span className="truncate font-mono text-[11px] text-text-tertiary">
              {userEmail}
            </span>
          )}
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="size-7 inline-flex items-center justify-center rounded-lg text-foreground-icon-secondary hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
          >
            <RiLogoutBoxRLine className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Sidebar */}
      <aside className="hidden lg:flex shrink-0 h-full p-2.5 pr-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
}
