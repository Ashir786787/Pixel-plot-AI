import { cn } from '@/utils/cn'

interface MockScreenshotProps {
  className?: string
  highlight?: boolean
}

export function MockScreenshot({ className, highlight = false }: MockScreenshotProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'overflow-hidden rounded-lg border border-line bg-surface shadow-sm',
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-line-soft bg-panel px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-critical/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-medium/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-low/70" />
        <span className="ml-2 h-5 flex-1 rounded-md bg-canvas ring-1 ring-line" />
      </div>

      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <div className="h-3 w-20 rounded bg-ink-faint/40" />
          <div className="flex gap-3">
            {[14, 12, 12, 16].map((w, i) => (
              <div key={i} className="h-2.5 rounded bg-line" style={{ width: w }} />
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="h-4 w-3/5 rounded bg-ink-faint/50" />
          <div className="h-4 w-2/5 rounded bg-ink-faint/30" />
          <div className="space-y-1.5 pt-1">
            <div className="h-2 w-4/5 rounded bg-line" />
            <div className="h-2 w-3/4 rounded bg-line" />
          </div>
          <div className="flex gap-2 pt-2">
            <div
              className={cn(
                'h-7 w-28 rounded-md',
                highlight ? 'bg-brand ring-2 ring-brand-500/40' : 'bg-brand/50',
              )}
            />
            <div className="h-7 w-24 rounded-md border border-line" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={cn(
                'space-y-2 rounded-lg border border-line-soft bg-panel p-3',
                i === 2 && highlight && 'ring-2 ring-medium/40',
              )}
            >
              <div className={cn('h-6 w-6 rounded', i % 2 ? 'bg-brand/25' : 'bg-line')} />
              <div className="h-2 w-3/4 rounded bg-ink-faint/30" />
              <div className="h-2 w-full rounded bg-line" />
              <div className="h-2 w-2/3 rounded bg-line" />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4 border-t border-line-soft pt-3">
          {[40, 32, 36, 28].map((w, i) => (
            <div key={i} className="h-2 rounded bg-line" style={{ width: w }} />
          ))}
        </div>
      </div>
    </div>
  )
}
