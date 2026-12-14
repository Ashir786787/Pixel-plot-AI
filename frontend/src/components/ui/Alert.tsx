import type { ReactNode } from 'react'
import { IconAlert, IconCheck, IconClose, IconShield } from '@/components/ui/icons'
import { cn } from '@/utils/cn'

type Tone = 'info' | 'success' | 'warning' | 'danger'

interface AlertProps {
  tone?: Tone
  title?: ReactNode
  children?: ReactNode
  onDismiss?: () => void
  className?: string
}

const tones: Record<Tone, { wrap: string; icon: string; Icon: typeof IconAlert }> = {
  info: { wrap: 'border-blue/30 bg-blue/10 text-blue', icon: 'text-blue', Icon: IconShield },
  success: { wrap: 'border-low/30 bg-low-soft text-low', icon: 'text-low', Icon: IconCheck },
  warning: { wrap: 'border-medium/30 bg-medium-soft text-medium', icon: 'text-medium', Icon: IconAlert },
  danger: { wrap: 'border-critical/30 bg-critical-soft text-critical', icon: 'text-critical', Icon: IconAlert },
}

export function Alert({ tone = 'info', title, children, onDismiss, className }: AlertProps) {
  const style = tones[tone]
  const Icon = style.Icon

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-control border px-3.5 py-3 text-sm', style.wrap, className)}
    >
      <Icon className={cn('mt-0.5 shrink-0 text-base', style.icon)} />
      <div className="min-w-0 flex-1 leading-relaxed">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title ? 'mt-0.5' : undefined)}>{children}</div> : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="focus-ring -m-1 shrink-0 rounded p-1 opacity-80 transition-opacity hover:opacity-100"
        >
          <IconClose className="text-sm" />
        </button>
      ) : null}
    </div>
  )
}
