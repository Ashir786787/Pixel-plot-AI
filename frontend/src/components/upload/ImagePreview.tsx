import { useEffect, useMemo } from 'react'
import { Tooltip } from '@/components/ui/Tooltip'
import { IconClose, IconImage } from '@/components/ui/icons'
import { MockScreenshot } from '@/components/ui/MockScreenshot'
import { formatBytes } from '@/utils/validation'

interface ImagePreviewProps {
  file: File
  onRemove: () => void
}

export function ImagePreview({ file, onRemove }: ImagePreviewProps) {
  const url = useMemo(() => URL.createObjectURL(file), [file])

  useEffect(
    () => () => {
      // A navigation can unmount the preview before the image finishes loading.
      // Revoking the blob URL immediately would log ERR_FILE_NOT_FOUND.
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    },
    [url],
  )

  return (
    <div className="rounded-card border border-line bg-canvas p-3">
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
        <Tooltip content="Remove screenshot">
          <button
            onClick={onRemove}
            className="focus-ring rounded-control border border-line bg-surface p-2 text-ink-soft transition-colors hover:border-critical/40 hover:text-critical"
            aria-label="Remove image"
          >
            <IconClose className="text-base" />
          </button>
        </Tooltip>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
        <IconImage aria-hidden="true" className="text-sm text-brand-500" />
        <span className="font-medium text-ink">{file.name}</span>
        <span aria-hidden="true">·</span>
        <span>{formatBytes(file.size)}</span>
      </div>
    </div>
  )
}
