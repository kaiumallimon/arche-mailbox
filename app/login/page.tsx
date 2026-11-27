"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RiMailLine, RiLockLine, RiArrowRightLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle, useThemeMode } from "@/components/application/theme/theme-toggle";
import { GradientASCII } from "@/components/ui/GradientASCII";
import { Input } from "@/components/base/input/input";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";

export default function LoginPage() {
  const router = useRouter();
  const theme = useThemeMode();
  const isDark = theme === "dark";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const darkColors = ["#00F5A0", "#00D68B", "#0B2924", "#080C0B"];
  const lightColors = ["#00F5A0", "#00D68B", "#059669", "#064E3B"];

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
    <main
      className={cx(
        "relative min-h-screen w-full flex flex-col justify-center items-center p-4 sm:p-6 overflow-hidden transition-colors duration-500",
        isDark ? "bg-[#080C0B] text-white" : "bg-[#F4F7F5] text-text-primary"
      )}
    >
      {/* Top Floating Theme Toggle */}
      <div className="absolute top-4 end-4 sm:top-6 sm:end-6 z-20">
        <ThemeToggle appearance="glass-segmented" />
      </div>

      {/* Interactive GradientASCII Background Shader */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <GradientASCII
          key={isDark ? "dark-ascii" : "light-ascii"}
          colors={isDark ? darkColors : lightColors}
          shape="horizon"
          characters=" ·:;+*·"
          cellSize={20}
          density={isDark ? 0.38 : 0.44}
          glyphOpacity={isDark ? 0.35 : 0.65}
          glow={isDark ? 0.5 : 0.7}
          depthOfField={0}
          flicker={0.12}
          softness={isDark ? 0.65 : 0.55}
          scale={1}
          flow={0.4}
          speed={0.45}
          gradientOpacity={isDark ? 0.75 : 0.88}
          grain={0.04}
          variation={0}
          mouseInteraction={true}
          scrambleRadius={0.15}
          clickEffect="wave"
          intro={true}
          lightMode={!isDark}
          className="w-full h-full"
        />
      </div>

      {/* Radial Vignette Overlays for Smooth Contrast */}
      <div
        className={cx(
          "pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500",
          isDark
            ? "bg-[radial-gradient(ellipse_at_center,rgba(8,12,11,0.25)_0%,rgba(8,12,11,0.75)_70%,#080C0B_100%)]"
            : "bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(244,247,245,0.08)_40%,rgba(244,247,245,0.4)_80%,rgba(244,247,245,0.7)_100%)]"
        )}
        aria-hidden="true"
      />
      <div
        className={cx(
          "pointer-events-none absolute inset-x-0 bottom-0 z-[1] transition-opacity duration-500",
          isDark
            ? "h-44 bg-gradient-to-t from-[#080C0B] to-transparent"
            : "h-28 bg-gradient-to-t from-[#F4F7F5]/70 to-transparent"
        )}
        aria-hidden="true"
      />

      {/* Radiant Mint Ambient Halo Behind the Card */}
      <div
        className={cx(
          "pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] z-[2] transition-all duration-500",
          isDark
            ? "w-[480px] h-[360px] bg-accent-500/15"
            : "w-[540px] h-[420px] bg-accent-500/25"
        )}
        aria-hidden="true"
      />

      {/* Main Authentication Card */}
      <div className="relative z-10 w-full flex flex-col items-center">
        <div className="w-full max-w-md mx-auto">
          <div
            style={{ "--autofill-bg": isDark ? "#0F1614" : "#F4F7F5" } as React.CSSProperties}
            className={cx(
              "relative rounded-3xl backdrop-blur-2xl p-8 sm:p-10 overflow-hidden transition-all duration-300",
              isDark
                ? "bg-[#0F1614]/75 shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
                : "bg-white/85 shadow-[0_20px_50px_rgba(0,0,0,0.06)]"
            )}
          >
            {/* Specular Top Rim Highlight */}
            <div
              className={cx(
                "pointer-events-none absolute inset-x-0 top-0 h-[1px]",
                isDark
                  ? "bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  : "bg-gradient-to-r from-transparent via-accent-500/40 to-transparent"
              )}
              aria-hidden="true"
            />

            {/* Arche Mint Ambient Glow */}
            <div
              className={cx(
                "pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-32 blur-3xl rounded-full",
                isDark ? "bg-accent-500/15" : "bg-accent-500/20"
              )}
              aria-hidden="true"
            />

            {/* Brand Header */}
            <div className="flex flex-col items-center text-center mb-8 relative z-10">
              <div className="mb-5 flex items-center justify-center">
                <BrandLogo />
              </div>
              <h1 className="text-title-1-medium text-text-primary tracking-tight font-heading">
                Private Email Workspace
              </h1>
              <p className="text-body-2-regular text-text-secondary mt-1.5 max-w-xs">
                Sign in to manage your{" "}
                <span className="font-serif-editorial italic text-sm px-0.5 text-text-primary">
                  Arche Technologies
                </span>{" "}
                mailboxes.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative z-10">
              <div className="flex flex-col gap-1.5">
                <Input
                  name="email"
                  type="email"
                  label="Workspace Email"
                  placeholder="admin@archetechnologies.online"
                  value={email}
                  onChange={setEmail}
                  leadingIcon={RiMailLine}
                  autoComplete="email"
                  isRequired
                  className="w-full"
                  fieldClassName={cx(
                    "border focus-within:!border-accent-500 focus-within:!ring-2 focus-within:!ring-accent-500/20 backdrop-blur-sm transition-all",
                    isDark
                      ? "!bg-transparent border-white/10 hover:border-white/20"
                      : "bg-background-secondary-default/80 border-border-button-default hover:border-border-button-hover"
                  )}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  label="Password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={setPassword}
                  leadingIcon={RiLockLine}
                  trailingAddon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="text-foreground-icon-tertiary hover:text-foreground-icon-primary transition-colors cursor-pointer flex items-center justify-center p-0.5 rounded outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                    >
                      {showPassword ? (
                        <RiEyeOffLine className="size-4" aria-hidden />
                      ) : (
                        <RiEyeLine className="size-4" aria-hidden />
                      )}
                    </button>
                  }
                  autoComplete="current-password"
                  isRequired
                  className="w-full"
                  fieldClassName={cx(
                    "border focus-within:!border-accent-500 focus-within:!ring-2 focus-within:!ring-accent-500/20 backdrop-blur-sm transition-all",
                    isDark
                      ? "!bg-transparent border-white/10 hover:border-white/20"
                      : "bg-background-secondary-default/80 border-border-button-default hover:border-border-button-hover"
                  )}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="medium"
                disabled={loading || !email || !password}
                className="w-full mt-2 !text-xs !font-semibold"
              >
                <span className="inline-flex items-center gap-2">
                  <span>{loading ? "Signing in…" : "Enter Workspace"}</span>
                  <RiArrowRightLine className="size-3.5 shrink-0" aria-hidden />
                </span>
              </Button>
            </form>

            {/* Footer Notice */}
            <div
              className={cx(
                "mt-8 pt-5 border-t flex items-center justify-center text-center relative z-10",
                isDark ? "border-white/10" : "border-border-button-default"
              )}
            >
              <p className="text-[12px] text-text-tertiary whitespace-nowrap">
                Private multi-inbox workspace · Authorized access only.
              </p>
            </div>
          </div>
        </div>

        {/* Studio Attribution Footer */}
        <div className="mt-8 text-center flex flex-col items-center">
          <p
            className={cx(
              "text-caption-1-regular transition-colors duration-300 font-sans tracking-tight",
              isDark ? "text-[#8E9F97]" : "text-text-tertiary"
            )}
          >
            Arche Technologies · Digital Product Studio
          </p>
        </div>
      </div>
    </main>
  );
}
