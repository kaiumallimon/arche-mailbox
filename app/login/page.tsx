"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RiMailLine, RiLockLine, RiArrowRightLine } from "@remixicon/react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Input } from "@/components/base/input/input";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Authentication failed");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Network error while signing in");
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

      <div className="w-full max-w-[420px]">
        <form
          onSubmit={handleSubmit}
          style={{ "--autofill-bg": "var(--bg-app)" } as React.CSSProperties}
          className="bg-background-primary-default border border-[var(--border-hairline)] rounded-2xl p-7 shadow-xs space-y-5"
        >
          <div className="flex flex-col items-center text-center pb-1">
            <div className="mb-3.5">
              <BrandLogo />
            </div>
            <h1 className="font-heading text-lg font-bold tracking-tight text-text-primary">
              Private Email Workspace
            </h1>
            <p className="mt-1 text-xs text-text-secondary">
              Sign in to manage your{" "}
              <span className="font-serif-editorial italic text-sm px-0.5 text-text-primary">
                Arche Technologies
              </span>{" "}
              mailboxes.
            </p>
          </div>

          <div className="space-y-4">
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
              className="w-full mt-2 !text-xs !font-semibold"
            >
              <span className="inline-flex items-center gap-2">
                <span>{loading ? "Signing in…" : "Enter Workspace"}</span>
                <RiArrowRightLine className="size-3.5 shrink-0" aria-hidden />
              </span>
            </Button>
          </div>

          <p className="pt-3 border-t border-[var(--border-hairline)] text-center text-[11px] text-text-tertiary">
            Private multi-inbox workspace · Arche Technologies
          </p>
        </form>
      </div>
    </div>
  );
}
