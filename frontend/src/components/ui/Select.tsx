import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { IconChevron } from '@/components/ui/icons'
import { cn } from '@/utils/cn'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode
  hint?: ReactNode
  error?: string
  wrapperClassName?: string
}

export function Select({
  label,
  hint,
  error,
  className,
  wrapperClassName,
  id,
  children,
  ...props
}: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const hintId = hint ? `${selectId}-hint` : undefined
  const errorId = error ? `${selectId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('w-full', wrapperClassName)}>
      {label ? (
        <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'focus-ring h-11 w-full appearance-none rounded-control border bg-canvas px-3.5 pr-9 text-sm text-ink transition-colors duration-200 ease-standard disabled:cursor-not-allowed disabled:opacity-60',
            error ? 'border-critical/70' : 'border-line hover:border-line focus:border-brand-500',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <IconChevron
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint"
        />
      </div>
      {hint && !error ? (
        <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-critical">
          <span aria-hidden="true">!</span>
          {error}
        </p>
      ) : null}
    </div>
  )
}
