import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

export interface TabItem<T extends string> {
  id: T
  label: ReactNode
  icon?: ReactNode
  disabled?: boolean
}

interface TabsProps<T extends string> {
  items: TabItem<T>[]
  value: T
  onChange: (id: T) => void
  label: string
  className?: string
}

export function Tabs<T extends string>({ items, value, onChange, label, className }: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const enabled = items.map((item, index) => ({ item, index })).filter(({ item }) => !item.disabled)
    if (enabled.length === 0) return
    const current = enabled.findIndex(({ item }) => item.id === value)

    let next = current
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (current + 1) % enabled.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (current - 1 + enabled.length) % enabled.length
    } else if (event.key === 'Home') {
      next = 0
    } else if (event.key === 'End') {
      next = enabled.length - 1
    } else {
      return
    }

    event.preventDefault()
    const target = enabled[next]
    onChange(target.item.id)
    refs.current[target.index]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={moveFocus}
      className={cn('inline-flex rounded-control border border-line bg-panel p-1', className)}
    >
      {items.map((item, index) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            ref={(element) => {
              refs.current[index] = element
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cn(
              'focus-ring inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-200 ease-standard disabled:cursor-not-allowed disabled:opacity-50',
              active
                ? 'bg-surface text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_20px_-14px_rgba(0,0,0,0.9)]'
                : 'text-ink-soft hover:bg-surface/60 hover:text-ink',
            )}
          >
            {item.icon ? <span className="text-base">{item.icon}</span> : null}
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
