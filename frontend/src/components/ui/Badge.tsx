import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

type Tone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger'

interface BadgeProps {
  children: ReactNode
  className?: string
  dot?: string
  tone?: Tone
}

const tones: Record<Tone, string> = {
  neutral: 'bg-line-soft text-ink-soft',
  brand: 'bg-brand-50 text-brand-600',
  info: 'bg-blue/10 text-blue',
  success: 'bg-low-soft text-low',
  warning: 'bg-medium-soft text-medium',
  danger: 'bg-critical-soft text-critical',
}

export function Badge({ children, className, dot, tone }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
        tone ? tones[tone] : undefined,
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', dot)} /> : null}
      {children}
    </span>
  )
}
