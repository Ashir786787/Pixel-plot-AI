import { useEffect, useMemo } from 'react'
import { IconClose, IconImage } from '@/components/ui/icons'
import { MockScreenshot } from '@/components/ui/MockScreenshot'
import { formatBytes } from '@/utils/validation'

interface ImagePreviewProps {
  file: File
  onRemove: () => void
}

export function ImagePreview({ file, onRemove }: ImagePreviewProps) {
  const url = useMemo(() => URL.createObjectURL(file), [file])

  useEffect(() => () => URL.revokeObjectURL(url), [url])

  return (
    <div className="rounded-xl border border-line bg-canvas p-3">
      <div className="flex items-start gap-3">
        <div className="flex-1 overflow-hidden rounded-lg bg-white">
          {url ? (
            <img
              src={url}
              alt={file.name}
              className="max-h-72 w-full object-contain"
            />
          ) : (
            <MockScreenshot />
          )}
        </div>
        <button
          onClick={onRemove}
          className="focus-ring rounded-lg border border-line bg-surface p-2 text-ink-soft hover:text-critical"
          aria-label="Remove image"
        >
          <IconClose className="text-base" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
        <IconImage className="text-sm text-brand" />
        <span className="font-medium text-ink">{file.name}</span>
        <span aria-hidden="true">·</span>
        <span>{formatBytes(file.size)}</span>
      </div>
    </div>
  )
}
