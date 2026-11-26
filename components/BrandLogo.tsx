import React from "react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 96 96"
        className="w-6 h-6 shrink-0 text-[#080C0B] dark:text-[#00F5A0] transition-colors"
        aria-label="Arche Technologies Symbol"
        role="img"
      >
        <path
          fill="currentColor"
          d="M8 72h16v16H8z M8 8h80v80H40V72h32V24H24v32H8z"
        />
      </svg>
      {!compact && (
        <div className="flex items-baseline gap-1.5 leading-none">
          <span className="font-sans font-bold tracking-tight text-base text-[var(--text-primary)]">
            Arche
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-secondary)]">
            Mail
          </span>
        </div>
      )}
    </div>
  );
}
