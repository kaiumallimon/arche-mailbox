import React from "react";

export function BrandLogo({
  compact = false,
  variant = "default",
}: {
  compact?: boolean;
  variant?: "default" | "sidebar";
}) {
  if (variant === "sidebar") {
    return (
      <div className="inline-flex items-center gap-2.5 select-none shrink-0">
        <div className="size-7 rounded-lg bg-[#123D35] dark:bg-[#00F5A0] text-white dark:text-[#080C0B] flex items-center justify-center shrink-0 shadow-xs">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 96 96"
            className="size-3.5"
            aria-label="Arche Mailbox Symbol"
            role="img"
          >
            <path
              fill="currentColor"
              d="M8 72h16v16H8z M8 8h80v80H40V72h32V24H24v32H8z"
            />
          </svg>
        </div>
        {!compact && (
          <div className="flex items-center gap-1 leading-none">
            <span className="font-sans font-semibold tracking-tight text-[14px] text-[var(--text-primary)]">
              Arche
            </span>
            <span className="font-sans font-normal tracking-tight text-[14px] text-[var(--text-muted)]">
              Mailbox
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 96 96"
        className="w-6 h-6 shrink-0 text-[#080C0B] dark:text-[#00F5A0] transition-colors"
        aria-label="Arche Mailbox Symbol"
        role="img"
      >
        <path
          fill="currentColor"
          d="M8 72h16v16H8z M8 8h80v80H40V72h32V24H24v32H8z"
        />
      </svg>
      {!compact && (
        <div className="flex items-baseline gap-1.5 leading-none">
          <span className="font-sans font-bold tracking-tight text-[16px] sm:text-[17px] text-[var(--text-primary)]">
            Arche
          </span>
          <span className="font-sans font-medium tracking-tight text-[16px] sm:text-[17px] text-[var(--text-secondary)]">
            Mailbox
          </span>
        </div>
      )}
    </div>
  );
}
