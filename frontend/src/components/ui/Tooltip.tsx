import { cloneElement, useId, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface TooltipProps {
  content: ReactNode
  children: ReactElement<{ 'aria-describedby'?: string }>
  side?: 'top' | 'bottom'
  className?: string
}

export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const id = useId()
  const trigger = cloneElement(children, { 'aria-describedby': id })

  return (
    <span className="group relative inline-flex">
      {trigger}
      <span
        role="tooltip"
        id={id}
        className={cn(
          'pointer-events-none absolute left-1/2 z-50 w-max max-w-[min(220px,calc(100vw-2rem))] -translate-x-1/2 rounded-control border border-line bg-surface-raised px-2.5 py-1.5 text-xs font-medium text-ink opacity-0 shadow-overlay transition-opacity duration-200 ease-standard group-hover:opacity-100 group-focus-within:opacity-100',
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
          className,
        )}
      >
        {content}
      </span>
    </span>
  )
}
