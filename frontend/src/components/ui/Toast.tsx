import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { IconAlert, IconCheck, IconClose, IconSparkles } from '@/components/ui/icons'
import { ToastContext, type ToastItem, type ToastTone } from '@/components/ui/toast-context'
import { cn } from '@/utils/cn'

const TOAST_DURATION_MS = 3600

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timers = useRef<number[]>([])

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer))
    },
    [],
  )

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = Date.now() + Math.random()
      setToasts((current) => [...current.slice(-2), { id, message, tone }])
      timers.current.push(window.setTimeout(() => dismiss(id), TOAST_DURATION_MS))
    },
    [dismiss],
  )

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'animate-fade-in-up pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-control border px-4 py-3 text-sm shadow-overlay sm:w-auto',
              toast.tone === 'success' && 'border-low/40 bg-surface text-ink',
              toast.tone === 'error' && 'border-critical/50 bg-surface text-ink',
              toast.tone === 'info' && 'border-brand-500/50 bg-surface text-ink',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 shrink-0 text-base',
                toast.tone === 'success' && 'text-low',
                toast.tone === 'error' && 'text-critical',
                toast.tone === 'info' && 'text-brand-500',
              )}
            >
              {toast.tone === 'success' ? (
                <IconCheck />
              ) : toast.tone === 'error' ? (
                <IconAlert />
              ) : (
                <IconSparkles />
              )}
            </span>
            <span className="min-w-0 flex-1 leading-relaxed">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="focus-ring -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-faint transition-colors hover:bg-line-soft hover:text-ink"
            >
              <IconClose className="text-sm" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
