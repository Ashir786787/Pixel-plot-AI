import { cn } from '@/utils/cn'

interface ProgressBarProps {
  value: number
  className?: string
  barClassName?: string
  label?: string
}

export function ProgressBar({ value, className, barClassName, label }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-line-soft', className)}
    >
      <div
        className={cn(
          'h-full rounded-full bg-brand transition-[width] duration-300 ease-standard motion-reduce:transition-none',
          barClassName,
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
