"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RiMailLine, RiLockLine, RiArrowRightLine, RiErrorWarningLine } from "@remixicon/react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Input } from "@/components/base/input/input";
import { Button } from "@/components/base/buttons/button";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-full w-full flex flex-col items-center justify-center bg-background-secondary-default bg-grid-hairline px-4 py-12">
      {/* Top-right BoardUI Theme Switcher */}
      <div className="absolute top-4 right-4">
        <ThemeToggle appearance="segmented" size="small" />
      </div>

      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4">
            <BrandLogo />
          </div>
          <h1 className="font-heading text-title-1-bold tracking-tight text-text-primary">
            Private Email Workspace
          </h1>
          <p className="mt-1.5 text-body-regular text-text-secondary">
            Sign in to manage your{" "}
            <span className="font-serif-editorial italic text-base text-text-primary">
              Arche Technologies
            </span>{" "}
            mailboxes.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ "--autofill-bg": "var(--bg-app)" } as React.CSSProperties}
          className="bg-background-primary-default border border-[var(--border-hairline)] rounded-2xl p-6 shadow-xs space-y-4"
        >
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-caption-1-medium text-red-600 dark:text-red-400">
              <RiErrorWarningLine className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <Input
            label="Workspace Email"
            type="email"
            autoComplete="email"
            leadingIcon={RiMailLine}
            fieldClassName="!bg-[var(--bg-app)] border !border-[var(--border-hairline)]"
            value={email}
            onChange={setEmail}
            placeholder="admin@archetechnologies.online"
          />

          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            leadingIcon={RiLockLine}
            fieldClassName="!bg-[var(--bg-app)] border !border-[var(--border-hairline)]"
            value={password}
            onChange={setPassword}
            placeholder="••••••••••••"
          />

          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            trailingIcon={RiArrowRightLine}
            className="w-full mt-2"
          >
            {loading ? "Signing in…" : "Enter Workspace"}
          </Button>
        </form>

        <p className="mt-6 text-center font-mono text-[11px] text-text-tertiary">
          AES-256-GCM encrypted credentials · HTTP-only session
        </p>
      </div>
    </div>
  );
}
