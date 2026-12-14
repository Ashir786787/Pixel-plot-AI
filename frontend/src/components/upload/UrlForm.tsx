import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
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
        <Input
          type="url"
          aria-label="Public page URL"
          value={value}
          disabled={disabled || submitting}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') handleSubmit()
          }}
          placeholder="https://example.com/pricing"
          startIcon={<IconLink />}
          wrapperClassName="flex-1"
          className="h-11"
        />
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
