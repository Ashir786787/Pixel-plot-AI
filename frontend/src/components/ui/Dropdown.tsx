import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { IconChevron } from '@/components/ui/icons'
import { cn } from '@/utils/cn'

export interface DropdownItem {
  id: string
  label: ReactNode
  icon?: ReactNode
  onSelect: () => void
  disabled?: boolean
}

interface DropdownProps {
  trigger: ReactNode
  label: string
  items: DropdownItem[]
  align?: 'left' | 'right'
  triggerClassName?: string
  menuClassName?: string
}

export function Dropdown({
  trigger,
  label,
  items,
  align = 'right',
  triggerClassName,
  menuClassName,
}: DropdownProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    if (!open) return

    function handlePointer(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleEscape)
    itemRefs.current.find((item) => item && !item.disabled)?.focus()

    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const enabled = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !item.disabled)
    if (enabled.length === 0) return

    const current = enabled.findIndex(({ index }) => itemRefs.current[index] === document.activeElement)
    let next = current

    if (event.key === 'ArrowDown') next = (current + 1) % enabled.length
    else if (event.key === 'ArrowUp') next = (current - 1 + enabled.length) % enabled.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = enabled.length - 1
    else if (event.key === 'Tab') {
      setOpen(false)
      return
    } else {
      return
    }

    event.preventDefault()
    itemRefs.current[enabled[next].index]?.focus()
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        className={cn('focus-ring inline-flex items-center gap-2 rounded-control', triggerClassName)}
      >
        {trigger}
        <IconChevron
          aria-hidden="true"
          className={cn('text-sm text-ink-faint transition-transform duration-200 ease-standard', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={label}
          onKeyDown={moveFocus}
          className={cn(
            'animate-fade-in absolute z-40 mt-2 min-w-56 rounded-card border border-line bg-surface p-1 shadow-overlay',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName,
          )}
        >
          {items.map((item, index) => (
            <button
              key={item.id}
              ref={(element) => {
                itemRefs.current[index] = element
              }}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                item.onSelect()
                setOpen(false)
              }}
              className="focus-ring flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-ink-soft transition-colors duration-150 ease-standard hover:bg-line-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {item.icon ? <span className="text-base text-ink-faint">{item.icon}</span> : null}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
