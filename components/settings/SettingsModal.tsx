"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Sliders,
  Mail,
  Palette,
  RefreshCw,
  Shield,
  Info,
  Plus,
  CheckCircle2,
  XCircle,
  Loader2,
  Trash2,
  Edit3,
  Power,
  Star,
  Server,
  KeyRound,
  Monitor,
  Sun,
  Moon,
} from "lucide-react";
import { applyTheme } from "@/components/ThemeController";
import type {
  EmailAccountPublic,
  SecurityMode,
  SessionInfo,
  UserPreferences,
} from "@/types/mail";

export type SettingsTab = "general" | "accounts" | "appearance" | "sync" | "security" | "about";

interface Props {
  open: boolean;
  initialTab?: SettingsTab;
  userEmail: string;
  preferences: UserPreferences;
  defaultImapHost: string;
  defaultImapPort: number;
  defaultSmtpHost: string;
  defaultSmtpPort: number;
  onClose: () => void;
  onPreferencesChange: (next: UserPreferences) => void;
  onAccountsChanged: () => void;
}

interface AccountFormState {
  id?: number;
  emailAddress: string;
  displayName: string;
  username: string;
  password: string;
  imapHost: string;
  imapPort: number;
  imapSecurity: SecurityMode;
  smtpHost: string;
  smtpPort: number;
  smtpSecurity: SecurityMode;
  smtpUsername: string;
  smtpPassword: string;
  separateSmtpAuth: boolean;
  isEnabled: boolean;
  isDefault: boolean;
  syncIntervalMinutes: number;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked
          ? "bg-[#123D35] dark:bg-[#00F5A0]"
          : "bg-[var(--border-strong)]"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#080C0B] transition-transform ${
          checked ? "translate-x-4.5" : "translate-x-1"
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  open,
  initialTab = "general",
  userEmail,
  preferences,
  defaultImapHost,
  defaultImapPort,
  defaultSmtpHost,
  defaultSmtpPort,
  onClose,
  onPreferencesChange,
  onAccountsChanged,
}: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [prefs, setPrefs] = useState<UserPreferences>(preferences);
  const [accounts, setAccounts] = useState<EmailAccountPublic[]>([]);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [form, setForm] = useState<AccountFormState>({
    emailAddress: "",
    displayName: "",
    username: "",
    password: "",
    imapHost: defaultImapHost,
    imapPort: defaultImapPort,
    imapSecurity: "ssl",
    smtpHost: defaultSmtpHost,
    smtpPort: defaultSmtpPort,
    smtpSecurity: "ssl",
    smtpUsername: "",
    smtpPassword: "",
    separateSmtpAuth: false,
    isEnabled: true,
    isDefault: false,
    syncIntervalMinutes: 5,
  });
  const [savingAccount, setSavingAccount] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    imap?: { ok: boolean; foldersCount?: number; latencyMs: number; error?: string };
    smtp?: { ok: boolean; latencyMs: number; error?: string };
  } | null>(null);
  const [testingConn, setTestingConn] = useState<"imap" | "smtp" | "both" | null>(null);
  const [syncingId, setSyncingId] = useState<number | "all" | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setPrefs(preferences);
    }
  }, [open, initialTab, preferences]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !accountModalOpen) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, accountModalOpen, onClose]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await fetch("/api/accounts");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setAccounts(d.accounts || []);
      }
    } finally {
      setLoadingAccounts(false);
    }
  }, [router]);

  const loadSessions = useCallback(async () => {
    const res = await fetch("/api/auth/sessions");
    if (res.ok) {
      const d = await res.json();
      setSessions(d.sessions || []);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadAccounts();
      loadSessions();
    }
  }, [open, loadAccounts, loadSessions]);

  async function savePreferences(patch: Partial<UserPreferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    onPreferencesChange(next);
    if (patch.theme) applyTheme(patch.theme);
    const res = await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) showToast("Preferences saved");
  }

  function openAddAccountModal() {
    setForm({
      emailAddress: "",
      displayName: "",
      username: "",
      password: "",
      imapHost: defaultImapHost,
      imapPort: defaultImapPort,
      imapSecurity: "ssl",
      smtpHost: defaultSmtpHost,
      smtpPort: defaultSmtpPort,
      smtpSecurity: "ssl",
      smtpUsername: "",
      smtpPassword: "",
      separateSmtpAuth: false,
      isEnabled: true,
      isDefault: accounts.length === 0,
      syncIntervalMinutes: 5,
    });
    setFormError(null);
    setTestResult(null);
    setAccountModalOpen(true);
  }

  function openEditAccountModal(acc: EmailAccountPublic) {
    setForm({
      id: acc.id,
      emailAddress: acc.emailAddress,
      displayName: acc.displayName,
      username: acc.username,
      password: "",
      imapHost: acc.imapHost,
      imapPort: acc.imapPort,
      imapSecurity: acc.imapSecurity,
      smtpHost: acc.smtpHost,
      smtpPort: acc.smtpPort,
      smtpSecurity: acc.smtpSecurity,
      smtpUsername: acc.smtpUsername,
      smtpPassword: "",
      separateSmtpAuth: acc.smtpUsername !== acc.username,
      isEnabled: acc.isEnabled,
      isDefault: acc.isDefault,
      syncIntervalMinutes: acc.syncIntervalMinutes,
    });
    setFormError(null);
    setTestResult(null);
    setAccountModalOpen(true);
  }

  async function handleTestConnection(protocol: "imap" | "smtp" | "both", existingId?: number) {
    setTestingConn(protocol);
    setFormError(null);
    try {
      const payload = existingId
        ? { accountId: existingId, protocol }
        : {
            accountId: form.id,
            protocol,
            imapHost: form.imapHost,
            imapPort: Number(form.imapPort),
            imapSecurity: form.imapSecurity,
            username: form.username || form.emailAddress,
            password: form.password || undefined,
            smtpHost: form.smtpHost,
            smtpPort: Number(form.smtpPort),
            smtpSecurity: form.smtpSecurity,
            smtpUsername: form.separateSmtpAuth
              ? form.smtpUsername
              : form.username || form.emailAddress,
            smtpPassword: form.separateSmtpAuth
              ? form.smtpPassword || undefined
              : form.password || undefined,
          };
      const res = await fetch("/api/accounts/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Connection test failed");
        return;
      }
      setTestResult((prev) => ({ ...prev, ...data }));
      if (existingId) {
        const imapOk = data.imap?.ok !== false;
        const smtpOk = data.smtp?.ok !== false;
        showToast(
          imapOk && smtpOk
            ? "Connection test passed"
            : data.imap?.error || data.smtp?.error || "Connection test failed"
        );
      }
    } finally {
      setTestingConn(null);
    }
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSavingAccount(true);
    try {
      if (form.id) {
        const body: Record<string, unknown> = {
          displayName: form.displayName,
          username: form.username,
          imapHost: form.imapHost,
          imapPort: Number(form.imapPort),
          imapSecurity: form.imapSecurity,
          smtpHost: form.smtpHost,
          smtpPort: Number(form.smtpPort),
          smtpSecurity: form.smtpSecurity,
          smtpUsername: form.separateSmtpAuth ? form.smtpUsername : form.username,
          isEnabled: form.isEnabled,
          isDefault: form.isDefault,
          syncIntervalMinutes: Number(form.syncIntervalMinutes),
        };
        if (form.password) body.password = form.password;
        if (form.separateSmtpAuth && form.smtpPassword) body.smtpPassword = form.smtpPassword;

        const res = await fetch(`/api/accounts/${form.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Failed to update account");
          return;
        }
        showToast("Account updated");
      } else {
        const res = await fetch("/api/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            emailAddress: form.emailAddress,
            displayName: form.displayName || form.emailAddress.split("@")[0],
            username: form.username || form.emailAddress,
            password: form.password,
            imapHost: form.imapHost,
            imapPort: Number(form.imapPort),
            imapSecurity: form.imapSecurity,
            smtpHost: form.smtpHost,
            smtpPort: Number(form.smtpPort),
            smtpSecurity: form.smtpSecurity,
            smtpUsername: form.separateSmtpAuth
              ? form.smtpUsername
              : form.username || form.emailAddress,
            smtpPassword: form.separateSmtpAuth ? form.smtpPassword : form.password,
            isEnabled: form.isEnabled,
            isDefault: form.isDefault,
            syncIntervalMinutes: Number(form.syncIntervalMinutes),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Failed to add account");
          return;
        }
        showToast("Email account added");
      }
      setAccountModalOpen(false);
      await loadAccounts();
      onAccountsChanged();
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleDeleteAccount(acc: EmailAccountPublic) {
    if (
      !window.confirm(
        `Remove ${acc.emailAddress} from Arche Mailbox? (Emails on the server are NOT deleted.)`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/accounts/${acc.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Account removed");
      await loadAccounts();
      onAccountsChanged();
    }
  }

  async function handleToggleEnabled(acc: EmailAccountPublic) {
    const res = await fetch(`/api/accounts/${acc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled: !acc.isEnabled }),
    });
    if (res.ok) {
      await loadAccounts();
      onAccountsChanged();
      showToast(acc.isEnabled ? "Account disabled" : "Account enabled");
    }
  }

  async function handleSetDefault(acc: EmailAccountPublic) {
    const res = await fetch(`/api/accounts/${acc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      await loadAccounts();
      onAccountsChanged();
      showToast(`${acc.emailAddress} set as default`);
    }
  }

  async function handleSync(accountId?: number) {
    setSyncingId(accountId ?? "all");
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId, force: true }),
      });
      if (res.ok) {
        await loadAccounts();
        onAccountsChanged();
        showToast("Synchronization complete");
      }
    } finally {
      setSyncingId(null);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    const res = await fetch("/api/auth/sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwMsg({ type: "err", text: data.error || "Failed to update password" });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPwMsg({ type: "ok", text: "Password updated and other sessions revoked." });
    loadSessions();
  }

  if (!open) return null;

  const navGroups: Array<{
    heading: string;
    items: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }>;
  }> = [
    {
      heading: "Settings",
      items: [
        { id: "general", label: "General", icon: <Sliders className="w-4 h-4" /> },
        { id: "appearance", label: "Appearance", icon: <Palette className="w-4 h-4" /> },
      ],
    },
    {
      heading: "Mailboxes",
      items: [
        { id: "accounts", label: "Email Accounts", icon: <Mail className="w-4 h-4" /> },
        { id: "sync", label: "Synchronization", icon: <RefreshCw className="w-4 h-4" /> },
      ],
    },
    {
      heading: "System",
      items: [
        { id: "security", label: "Security", icon: <Shield className="w-4 h-4" /> },
        { id: "about", label: "Application Info", icon: <Info className="w-4 h-4" /> },
      ],
    },
  ];

  const tabTitles: Record<SettingsTab, string> = {
    general: "General",
    accounts: "Email Accounts",
    appearance: "Appearance",
    sync: "Synchronization",
    security: "Security",
    about: "Application Info",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-[900px] h-full sm:h-[82vh] sm:max-h-[680px] flex flex-col md:flex-row bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] sm:rounded-2xl shadow-2xl overflow-hidden">
        {/* Full-Height Left Navigation Sidebar */}
        <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 md:p-3.5 overflow-x-auto md:overflow-y-auto">
          <div className="flex md:flex-col gap-4 min-w-max md:min-w-0">
            {navGroups.map((group) => (
              <div key={group.heading} className="flex md:flex-col gap-1">
                <span className="hidden md:block px-2.5 pb-1 text-[11px] font-medium text-[var(--text-muted)]">
                  {group.heading}
                </span>
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--bg-surface)] dark:bg-[#15221F] text-[var(--text-primary)] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-[var(--border-hairline)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] border border-transparent"
                      }`}
                    >
                      <span className={active ? "text-[#123D35] dark:text-[#00F5A0]" : "text-[var(--text-muted)]"}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        {/* Right Content Pane */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-surface)]">
          {/* Clean Top Title + Circular Close Button */}
          <div className="px-6 pt-5 pb-3 flex items-center justify-between shrink-0">
            <h2 className="font-heading font-bold text-lg tracking-tight text-[var(--text-primary)]">
              {tabTitles[activeTab]}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full flex items-center justify-center bg-[var(--bg-app)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              aria-label="Close settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Scrollable Tab Body */}
          <main className="flex-1 overflow-y-auto px-6 pb-6 space-y-5">
            {/* 1. GENERAL */}
            {activeTab === "general" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Identity &amp; Workspace
                  </p>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 divide-y divide-[var(--border-hairline)]">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">Default sending account</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Choose which mailbox is selected when composing new emails
                        </p>
                      </div>
                      <select
                        value={prefs.defaultAccountId ?? ""}
                        onChange={(e) =>
                          savePreferences({
                            defaultAccountId: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs max-w-[210px]"
                      >
                        <option value="">Account marked Default</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.emailAddress}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">Message density</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Adjust vertical spacing in the Unified Inbox list
                        </p>
                      </div>
                      <select
                        value={prefs.density}
                        onChange={(e) =>
                          savePreferences({
                            density: e.target.value as UserPreferences["density"],
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                      >
                        <option value="compact">Compact</option>
                        <option value="comfortable">Comfortable</option>
                        <option value="spacious">Spacious</option>
                      </select>
                    </div>

                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">Time zone</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Used for message timestamps and sync schedules
                        </p>
                      </div>
                      <input
                        type="text"
                        value={prefs.timezone}
                        onChange={(e) => setPrefs({ ...prefs, timezone: e.target.value })}
                        onBlur={() => savePreferences({ timezone: prefs.timezone })}
                        className="w-36 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-right"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Signature
                  </p>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold">Default email signature</p>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        Auto-saved on blur
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={prefs.defaultSignature}
                      onChange={(e) => setPrefs({ ...prefs, defaultSignature: e.target.value })}
                      onBlur={() => savePreferences({ defaultSignature: prefs.defaultSignature })}
                      placeholder={"Best regards,\nArche Technologies"}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 2. EMAIL ACCOUNTS */}
            {activeTab === "accounts" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 px-4 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold">Connected Mailboxes</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Add Namecheap or custom IMAP/SMTP accounts. Passwords are AES-256-GCM encrypted.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddAccountModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#123D35] hover:bg-[#0D2E28] text-white dark:bg-[#00F5A0] dark:hover:bg-[#00D68B] dark:text-[#080C0B] shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Account</span>
                  </button>
                </div>

                {loadingAccounts ? (
                  <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                    Loading configured accounts…
                  </div>
                ) : accounts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-app)]/40 p-8 text-center space-y-2.5">
                    <Server className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
                    <p className="font-heading font-semibold text-sm">No email accounts configured</p>
                    <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                      Add your Namecheap mailboxes using IMAP {defaultImapHost}:{defaultImapPort} and SMTP {defaultSmtpHost}:{defaultSmtpPort}.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 divide-y divide-[var(--border-hairline)]">
                    {accounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {acc.displayName}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                              &lt;{acc.emailAddress}&gt;
                            </span>
                            {acc.isDefault && (
                              <span className="px-2 py-0.5 rounded-full font-mono text-[10px] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]">
                                Default
                              </span>
                            )}
                            {!acc.isEnabled && (
                              <span className="px-2 py-0.5 rounded-full font-mono text-[10px] bg-zinc-500/15 text-[var(--text-muted)]">
                                Disabled
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                            <span>IMAP {acc.imapHost}:{acc.imapPort}</span>
                            <span>SMTP {acc.smtpHost}:{acc.smtpPort}</span>
                            {acc.lastSyncStatus === "ok" && (
                              <span className="inline-flex items-center gap-1 text-[#123D35] dark:text-[#00F5A0]">
                                <CheckCircle2 className="w-3 h-3" />
                                {acc.lastSyncAt ? new Date(acc.lastSyncAt).toLocaleString() : "Synced"}
                              </span>
                            )}
                            {acc.lastSyncStatus === "error" && (
                              <span className="inline-flex items-center gap-1 text-red-500">
                                <XCircle className="w-3 h-3" />
                                {acc.lastSyncError || "Sync error"}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTestConnection("both", acc.id)}
                            disabled={testingConn !== null}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[11px] font-medium cursor-pointer"
                          >
                            Test
                          </button>
                          {!acc.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleSetDefault(acc)}
                              className="p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
                              title="Set as default"
                            >
                              <Star className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleEnabled(acc)}
                            className={`p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] cursor-pointer ${
                              acc.isEnabled
                                ? "text-[#123D35] dark:text-[#00F5A0]"
                                : "text-[var(--text-muted)]"
                            }`}
                            title={acc.isEnabled ? "Disable account" : "Enable account"}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditAccountModal(acc)}
                            className="p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
                            title="Edit account"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAccount(acc)}
                            className="p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-red-500/10 text-[var(--text-secondary)] hover:text-red-500 cursor-pointer"
                            title="Remove account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. APPEARANCE */}
            {activeTab === "appearance" && (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Interface Theme
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { id: "light", label: "Light Mode", desc: "Cool White surface", icon: <Sun className="w-4 h-4" /> },
                      { id: "dark", label: "Dark Mode", desc: "Obsidian Ink surface", icon: <Moon className="w-4 h-4" /> },
                      { id: "system", label: "System", desc: "Match OS preference", icon: <Monitor className="w-4 h-4" /> },
                    ] as const
                  ).map((item) => {
                    const active = prefs.theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => savePreferences({ theme: item.id })}
                        className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#123D35] dark:border-[#00F5A0] bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-app)]/60 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                        }`}
                      >
                        <div className="mt-0.5">{item.icon}</div>
                        <div>
                          <p className="text-xs font-semibold">{item.label}</p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. SYNCHRONIZATION */}
            {activeTab === "sync" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 divide-y divide-[var(--border-hairline)]">
                  <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold">Sync all enabled mailboxes</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Incremental UID-based IMAP sync (plus 5-minute cPanel cron schedule)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSync()}
                      disabled={syncingId !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingId === "all" ? "animate-spin" : ""}`} />
                      <span>Sync Now</span>
                    </button>
                  </div>

                  <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold">Synchronization interval</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Minimum 5 minutes on Namecheap Stellar shared hosting
                      </p>
                    </div>
                    <select
                      value={prefs.syncIntervalMinutes}
                      onChange={(e) =>
                        savePreferences({ syncIntervalMinutes: Number(e.target.value) })
                      }
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                    >
                      <option value={5}>Every 5 min</option>
                      <option value={10}>Every 10 min</option>
                      <option value={15}>Every 15 min</option>
                      <option value={30}>Every 30 min</option>
                      <option value={60}>Hourly</option>
                    </select>
                  </div>
                </div>

                {accounts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">
                      Per-Account Status
                    </p>
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 divide-y divide-[var(--border-hairline)]">
                      {accounts.map((acc) => (
                        <div key={acc.id} className="px-4 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{acc.emailAddress}</p>
                            <p className="font-mono text-[10px] text-[var(--text-muted)]">
                              {acc.lastSyncAt
                                ? `Last sync: ${new Date(acc.lastSyncAt).toLocaleString()}`
                                : "Never synced"}{" "}
                              · {acc.lastSyncStatus}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSync(acc.id)}
                            disabled={syncingId !== null || !acc.isEnabled}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs hover:bg-[var(--bg-surface-hover)] cursor-pointer disabled:opacity-50"
                          >
                            {syncingId === acc.id ? "Syncing…" : "Sync"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. SECURITY */}
            {activeTab === "security" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Privacy &amp; Encryption
                  </p>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 divide-y divide-[var(--border-hairline)]">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold">Block remote images by default</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Prevents tracking pixels until you click Load Images
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={prefs.blockRemoteImages}
                        onChange={(next) => savePreferences({ blockRemoteImages: next })}
                        label="Block remote images"
                      />
                    </div>
                    <div className="px-4 py-3 flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                      <KeyRound className="w-4 h-4 shrink-0 text-[#123D35] dark:text-[#00F5A0]" />
                      <span>
                        Mailbox IMAP/SMTP credentials are encrypted at rest with{" "}
                        <strong className="font-mono">AES-256-GCM</strong>.
                      </span>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleChangePassword}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 p-4 space-y-3"
                >
                  <p className="text-xs font-semibold">Change Workspace Password</p>
                  {pwMsg && (
                    <p
                      className={`text-xs ${
                        pwMsg.type === "ok" ? "text-[#123D35] dark:text-[#00F5A0]" : "text-red-500"
                      }`}
                    >
                      {pwMsg.text}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                    />
                    <input
                      type="password"
                      required
                      minLength={10}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 10 chars)"
                      className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B] cursor-pointer"
                  >
                    Update Password
                  </button>
                </form>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold">Active Sessions</p>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/auth/sessions", { method: "DELETE" });
                        loadSessions();
                        showToast("Other sessions revoked");
                      }}
                      className="text-[11px] text-red-500 hover:underline cursor-pointer"
                    >
                      Revoke all others
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)] text-xs">
                    {sessions.map((s) => (
                      <div key={s.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] truncate">
                            {s.ipAddress || "Unknown IP"} {s.isCurrent ? "(Current)" : ""}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {s.userAgent || "Unknown device"} · Expires{" "}
                            {new Date(s.expiresAt).toLocaleDateString()}
                          </p>
                        </div>
                        {!s.isCurrent && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/auth/sessions?id=${s.id}`, { method: "DELETE" });
                              loadSessions();
                            }}
                            className="text-red-500 hover:underline shrink-0 cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6. APPLICATION INFO */}
            {activeTab === "about" && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]/60 divide-y divide-[var(--border-hairline)] text-xs">
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-[var(--text-secondary)]">Application</span>
                  <span className="font-mono">Arche Mailbox v1.0.0</span>
                </div>
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-[var(--text-secondary)]">Stack</span>
                  <span className="font-mono">Next.js 16 · Node.js · MariaDB · ImapFlow · Nodemailer</span>
                </div>
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-[var(--text-secondary)]">Recommended Mail Host</span>
                  <span className="font-mono">{defaultImapHost} (IMAP 993 / SMTP 465 SSL)</span>
                </div>
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-[var(--text-secondary)]">Storage Strategy</span>
                  <span className="font-mono">Metadata cached in MySQL · Bodies streamed from IMAP</span>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Add / Edit Account Sub-Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4">
            <h3 className="font-heading font-bold text-lg">
              {form.id ? "Edit Email Account" : "Add Email Account"}
            </h3>

            {formError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
                {formError}
              </div>
            )}

            {testResult && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs space-y-1">
                {testResult.imap && (
                  <div className="flex items-center gap-2">
                    {testResult.imap.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#123D35] dark:text-[#00F5A0]" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-500" />
                    )}
                    <span>
                      IMAP:{" "}
                      {testResult.imap.ok
                        ? `Connected (${testResult.imap.foldersCount} folders, ${testResult.imap.latencyMs}ms)`
                        : testResult.imap.error}
                    </span>
                  </div>
                )}
                {testResult.smtp && (
                  <div className="flex items-center gap-2">
                    {testResult.smtp.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#123D35] dark:text-[#00F5A0]" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-500" />
                    )}
                    <span>
                      SMTP:{" "}
                      {testResult.smtp.ok
                        ? `Verified (${testResult.smtp.latencyMs}ms)`
                        : testResult.smtp.error}
                    </span>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(form.id)}
                    value={form.emailAddress}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        emailAddress: e.target.value,
                        username: f.username || e.target.value,
                      }))
                    }
                    placeholder="hello@archetechnologies.online"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={form.displayName}
                    onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                    placeholder="Arche Support"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Password {form.id ? "(leave blank to keep)" : ""}
                  </label>
                  <input
                    type="password"
                    required={!form.id}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Incoming Mail (IMAP)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={form.imapHost}
                    onChange={(e) => setForm((f) => ({ ...f, imapHost: e.target.value }))}
                    placeholder="IMAP Host"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  />
                  <input
                    type="number"
                    required
                    value={form.imapPort}
                    onChange={(e) => setForm((f) => ({ ...f, imapPort: Number(e.target.value) }))}
                    className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] font-mono"
                  />
                  <select
                    value={form.imapSecurity}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, imapSecurity: e.target.value as SecurityMode }))
                    }
                    className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  >
                    <option value="ssl">SSL/TLS</option>
                    <option value="starttls">STARTTLS</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Outgoing Mail (SMTP)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={form.smtpHost}
                    onChange={(e) => setForm((f) => ({ ...f, smtpHost: e.target.value }))}
                    placeholder="SMTP Host"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  />
                  <input
                    type="number"
                    required
                    value={form.smtpPort}
                    onChange={(e) => setForm((f) => ({ ...f, smtpPort: Number(e.target.value) }))}
                    className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] font-mono"
                  />
                  <select
                    value={form.smtpSecurity}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, smtpSecurity: e.target.value as SecurityMode }))
                    }
                    className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                  >
                    <option value="ssl">SSL/TLS</option>
                    <option value="starttls">STARTTLS</option>
                    <option value="none">None</option>
                  </select>
                </div>
                <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.separateSmtpAuth}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, separateSmtpAuth: e.target.checked }))
                    }
                  />
                  <span>Use separate SMTP username/password</span>
                </label>
                {form.separateSmtpAuth && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <input
                      type="text"
                      value={form.smtpUsername}
                      onChange={(e) => setForm((f) => ({ ...f, smtpUsername: e.target.value }))}
                      placeholder="SMTP username"
                      className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                    />
                    <input
                      type="password"
                      value={form.smtpPassword}
                      onChange={(e) => setForm((f) => ({ ...f, smtpPassword: e.target.value }))}
                      placeholder={form.id ? "Leave blank to keep" : "SMTP password"}
                      className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)]"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-[var(--border-hairline)]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, isEnabled: e.target.checked }))}
                  />
                  <span>Enabled</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                  />
                  <span>Default sending account</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTestConnection("imap")}
                    disabled={testingConn !== null}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                  >
                    {testingConn === "imap" ? "Testing…" : "Test IMAP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestConnection("smtp")}
                    disabled={testingConn !== null}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                  >
                    {testingConn === "smtp" ? "Testing…" : "Test SMTP"}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAccount}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-semibold bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B] cursor-pointer disabled:opacity-50"
                  >
                    {savingAccount && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Account</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-[70] px-4 py-2.5 rounded-lg bg-[#123D35] text-white dark:bg-[#00F5A0] dark:text-[#080C0B] text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
