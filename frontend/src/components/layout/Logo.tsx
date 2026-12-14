export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-control bg-gradient-to-br from-brand-500 to-brand text-white shadow-[0_8px_18px_-10px_rgba(124,58,237,0.95)] ring-1 ring-inset ring-white/15">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
          <path
            d="M4 15.5 12 4l8 11.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 10.5v9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="19.5" r="1.6" fill="currentColor" />
        </svg>
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block text-sm font-bold tracking-tight text-ink">
            Pixel Plot
          </span>
          <span className="block text-[11px] text-ink-soft">Website audit platform</span>
        </span>
      ) : null}
    </div>
  )
}
