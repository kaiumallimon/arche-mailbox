import React from "react";
import { Skeleton } from "@/components/base/skeleton/skeleton";

export function WorkspaceSkeleton() {
  return (
    <div
      className="h-full w-full flex overflow-hidden bg-[var(--bg-body)]"
      aria-busy="true"
      aria-label="Loading email workspace"
    >
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden lg:flex w-64 shrink-0 h-full flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-chrome)]">
        <div>
          {/* Brand Header */}
          <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[var(--border-hairline)]">
            <Skeleton className="size-5 rounded" />
            <Skeleton className="h-3.5 w-28 rounded" />
          </div>

          {/* Compose Button */}
          <div className="p-3">
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>

          {/* Primary Nav */}
          <div className="px-2.5 space-y-1.5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 px-2.5 py-2">
                <Skeleton className="size-4 rounded" />
                <Skeleton className={`h-3 rounded ${i === 0 ? "w-24" : "w-16"}`} />
              </div>
            ))}
          </div>

          {/* Mailboxes Section */}
          <div className="px-2.5 pt-6 space-y-2.5">
            <div className="px-2.5 flex items-center justify-between">
              <Skeleton className="h-2.5 w-16 rounded" />
              <Skeleton className="h-2.5 w-10 rounded" />
            </div>
            <div className="px-2.5 flex items-center gap-2 py-1.5">
              <Skeleton className="size-2.5 rounded-full" />
              <Skeleton className="h-3 w-36 rounded" />
            </div>
            <div className="ms-3.5 ps-2.5 border-s border-[var(--border-hairline)] space-y-1.5">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex items-center gap-2.5 px-2.5 py-1.5">
                  <Skeleton className="size-3.5 rounded" />
                  <Skeleton className="h-3 w-14 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="p-2.5 space-y-2">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-4 rounded" />
              <Skeleton className="h-3 w-12 rounded" />
            </div>
            <Skeleton className="h-6 w-14 rounded-full" />
          </div>
          <div className="flex items-center gap-2.5 px-2.5 py-1.5">
            <Skeleton className="size-4 rounded" />
            <Skeleton className="h-3 w-24 rounded" />
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] p-2.5 flex items-center gap-2">
            <Skeleton className="size-7 rounded-full shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="h-2.5 w-28 rounded" />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Search & Action Bar */}
        <header className="h-14 px-3 sm:px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-chrome)] flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Skeleton className="lg:hidden size-8 rounded-lg shrink-0" />
            <Skeleton className="h-8 w-full max-w-md rounded-lg" />
            <Skeleton className="h-8 w-16 rounded-lg shrink-0" />
          </div>
          <Skeleton className="h-8 w-16 rounded-lg shrink-0" />
        </header>

        {/* Split Mail List + Reading Pane */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Message List Pane */}
          <div className="w-full md:w-[360px] lg:w-[390px] xl:w-[420px] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-chrome)] flex flex-col">
            <div className="h-11 px-4 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
              <Skeleton className="h-3.5 w-24 rounded" />
              <Skeleton className="h-3 w-12 rounded" />
            </div>
            <div className="flex-1 overflow-hidden">
              {[...Array(7)].map((_, i) => (
                <div
                  key={i}
                  className="px-4 py-3.5 border-b border-[var(--border-hairline)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3 w-32 rounded" />
                    <Skeleton className="h-2.5 w-12 rounded" />
                  </div>
                  <Skeleton className="h-3.5 w-4/5 rounded" />
                  <Skeleton className="h-4 w-36 rounded" />
                </div>
              ))}
            </div>
          </div>

          {/* Reading Pane */}
          <div className="hidden md:flex flex-1 flex-col bg-[var(--bg-body)]">
            <div className="h-11 px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-chrome)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Skeleton className="h-7 w-16 rounded-lg" />
                <Skeleton className="h-7 w-20 rounded-lg" />
                <Skeleton className="h-7 w-16 rounded-lg" />
              </div>
              <div className="flex items-center gap-1.5">
                <Skeleton className="size-7 rounded-lg" />
                <Skeleton className="size-7 rounded-lg" />
                <Skeleton className="size-7 rounded-lg" />
              </div>
            </div>
            <div className="p-6 sm:p-8 max-w-2xl space-y-6">
              <div className="space-y-3">
                <Skeleton className="h-3 w-40 rounded" />
                <Skeleton className="h-6 w-3/4 rounded" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-40 rounded" />
                  <Skeleton className="h-3 w-28 rounded" />
                </div>
              </div>
              <div className="space-y-2.5 pt-2">
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-11/12 rounded" />
                <Skeleton className="h-3.5 w-4/5 rounded" />
                <Skeleton className="h-3.5 w-2/3 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
