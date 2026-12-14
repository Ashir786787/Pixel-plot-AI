import { useRef, useState, type DragEvent } from 'react'
import { IconAlert, IconUpload } from '@/components/ui/icons'
import { cn } from '@/utils/cn'
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES, validateImageFile } from '@/utils/validation'

interface DropzoneProps {
  onSelect: (file: File) => void
  error?: string
  onError: (error: string | undefined) => void
}

export function Dropzone({ onSelect, error, onError }: DropzoneProps) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFile(file: File | undefined) {
    if (!file) return
    const result = validateImageFile(file)
    if (!result.valid) {
      onError(result.error)
      return
    }
    onError(undefined)
    onSelect(file)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click()
        }}
        role="button"
        tabIndex={0}
        className={cn(
          'focus-ring flex cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed px-6 py-12 text-center transition-colors duration-200 ease-standard',
          dragging
            ? 'border-brand-500 bg-brand-50'
            : 'border-line bg-canvas hover:border-brand-500/70 hover:bg-brand-50/40',
        )}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-control border border-brand-500/30 bg-brand-50 text-brand-500 shadow-glow">
          <IconUpload className="text-xl" />
        </span>
        <p className="mt-4 text-sm font-semibold text-ink">
          Drag and drop a screenshot here
        </p>
        <p className="mt-1 text-xs text-ink-soft">
          or <span className="font-medium text-brand-600">browse files</span> — PNG or JPG, up to{' '}
          {MAX_IMAGE_BYTES / (1024 * 1024)} MB
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>

      {error ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-critical">
          <IconAlert className="text-sm" />
          {error}
        </p>
      ) : null}
    </div>
  )
}
