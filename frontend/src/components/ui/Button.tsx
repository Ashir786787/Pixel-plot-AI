import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  loading?: boolean
}

const variants: Record<Variant, string> = {
  primary:
    'border border-brand-500/50 bg-brand text-white shadow-[0_10px_24px_-14px_rgba(124,58,237,0.95)] hover:bg-brand-hover hover:shadow-[0_14px_28px_-14px_rgba(124,58,237,1)] active:bg-brand-hover disabled:bg-brand disabled:opacity-60',
  secondary:
    'border border-line bg-surface/80 text-ink hover:border-brand-500/40 hover:bg-surface-raised active:bg-line-soft',
  ghost: 'text-ink-soft hover:bg-surface hover:text-ink active:bg-line-soft',
  danger:
    'border border-critical/40 bg-critical-soft text-critical hover:border-critical/60 hover:bg-critical/15 active:bg-critical/20',
}

const sizes: Record<Size, string> = {
  sm: 'min-h-10 px-3.5 py-2 text-sm gap-1.5',
  md: 'min-h-11 px-4 py-2.5 text-sm gap-2',
  lg: 'min-h-12 px-5 py-3 text-[15px] gap-2',
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  className,
  children,
  type = 'button',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'focus-ring inline-flex items-center justify-center rounded-control font-medium transition-colors duration-200 ease-standard active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  )
}
