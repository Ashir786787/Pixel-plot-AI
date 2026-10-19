export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white shadow-sm">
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
          <span className="block text-sm font-bold tracking-tight text-white">
            PixelPilot <span className="text-brand-500">AI</span>
          </span>
          <span className="block text-[11px] text-navy-400">UI/UX Intelligence Auditor</span>
        </span>
      ) : null}
    </div>
  )
}
