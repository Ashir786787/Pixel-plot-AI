import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center overflow-hidden rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-brand-500/10 blur-2xl"
      />
      <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-brand-500/25 bg-brand-50 text-brand-600 shadow-glow">
        {icon}
      </div>
      <h3 className="relative mt-4 text-base font-semibold text-ink">{title}</h3>
      <p className="relative mt-1 max-w-sm text-sm leading-relaxed text-ink-soft">{description}</p>
      {action ? <div className="relative mt-5">{action}</div> : null}
    </div>
  )
}
