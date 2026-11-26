"use client";

import { useEffect } from "react";

export type ThemePreference = "light" | "dark" | "system";

export function applyTheme(theme: ThemePreference) {
  try {
    localStorage.setItem("arche_mail_theme", theme);
  } catch {
    // ignore
  }
  const root = document.documentElement;
  const isDark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (isDark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function ThemeController({ theme }: { theme: ThemePreference }) {
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [theme]);

  return null;
}
