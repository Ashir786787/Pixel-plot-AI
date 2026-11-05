import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { IconAlert, IconArrowRight, IconLink } from '@/components/ui/icons'
import { validateUrl } from '@/utils/validation'

interface UrlFormProps {
  onSubmit?: (url: string) => void
  disabled?: boolean
  submitting?: boolean
}

export function UrlForm({ onSubmit, disabled = false, submitting = false }: UrlFormProps) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()

  function handleSubmit() {
    if (disabled || submitting) return
    const result = validateUrl(value.trim())
    if (!result.valid) {
      setError(result.error)
      return
    }
    setError(undefined)
    onSubmit?.(value.trim())
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <IconLink className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-ink-faint" />
          <input
            type="url"
            value={value}
            disabled={disabled || submitting}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleSubmit()
            }}
            placeholder="https://example.com/pricing"
            className="focus-ring h-11 w-full rounded-lg border border-line bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-ink-faint disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        <Button
          size="lg"
          onClick={handleSubmit}
          disabled={disabled || submitting}
          icon={<IconArrowRight />}
        >
          {submitting ? 'Capturing…' : 'Capture'}
        </Button>
      </div>
      {error ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-critical">
          <IconAlert className="text-sm" />
          {error}
        </p>
      ) : (
        <p className="mt-2 text-xs text-ink-soft">
          Only public http/https pages can be captured. Private and internal addresses are blocked.
        </p>
      )}
    </div>
  )
}
