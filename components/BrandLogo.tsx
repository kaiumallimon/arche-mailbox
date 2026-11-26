import React from "react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 144 144"
        className="w-6 h-6 shrink-0 text-[#123D35] dark:text-[#00F5A0]"
        aria-hidden="true"
      >
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M34 24L79 120" />
          <path d="M80 24L34 120" />
          <path d="M57 72H122" />
        </g>
      </svg>
      {!compact && (
        <div className="flex items-baseline gap-1.5">
          <span className="font-heading font-bold tracking-tight text-base text-[var(--text-primary)]">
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
