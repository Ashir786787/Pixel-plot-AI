import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode
  hint?: ReactNode
  error?: string
  startIcon?: ReactNode
  endIcon?: ReactNode
  wrapperClassName?: string
}

export function Input({
  label,
  hint,
  error,
  startIcon,
  endIcon,
  className,
  wrapperClassName,
  id,
  ...props
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('w-full', wrapperClassName)}>
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {startIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-ink-faint"
          >
            {startIcon}
          </span>
        ) : null}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'focus-ring h-11 w-full rounded-control border bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-faint transition-colors duration-200 ease-standard hover:border-line focus:border-brand-500 disabled:cursor-not-allowed disabled:opacity-60',
            error ? 'border-critical/70' : 'border-line hover:border-line focus:border-brand-500',
            startIcon ? 'pl-10' : undefined,
            endIcon ? 'pr-10' : undefined,
            className,
          )}
          {...props}
        />
        {endIcon ? (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-ink-faint">
            {endIcon}
          </span>
        ) : null}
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
