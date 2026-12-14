import { Button } from '@/components/ui/Button'
import {
  IconCompare,
  IconCopy,
  IconDownload,
  IconLayers,
  IconTrash,
} from '@/components/ui/icons'

interface ExportActionsProps {
  onDelete: () => void
  deleting?: boolean
  onGenerateRedesign: () => void
  onExportPdf: () => void
  onCompare: () => void
  onCopyLink: () => void
  generatingRedesign?: boolean
  exportingPdf?: boolean
  hasRedesign?: boolean
}

export function ExportActions({
  onDelete,
  deleting = false,
  onGenerateRedesign,
  onExportPdf,
  onCompare,
  onCopyLink,
  generatingRedesign = false,
  exportingPdf = false,
  hasRedesign = false,
}: ExportActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        icon={<IconLayers />}
        onClick={onGenerateRedesign}
        disabled={generatingRedesign}
        title={
          hasRedesign
            ? 'Regenerate the redesign specification with the model'
            : 'Generate a redesign specification with the model'
        }
      >
        {generatingRedesign
          ? 'Generating…'
          : hasRedesign
            ? 'Regenerate redesign'
            : 'Generate redesign'}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        icon={<IconDownload />}
        onClick={onExportPdf}
        disabled={exportingPdf}
      >
        {exportingPdf ? 'Preparing PDF…' : 'Export PDF'}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        icon={<IconCompare />}
        onClick={onCompare}
        title="Compare this analysis with another completed report"
      >
        Compare
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon={<IconCopy />}
        onClick={onCopyLink}
        title="Copy a link to this report"
      >
        Copy link
      </Button>
      <Button
        variant="danger"
        size="sm"
        icon={<IconTrash />}
        onClick={onDelete}
        disabled={deleting}
      >
        {deleting ? 'Deleting…' : 'Delete'}
      </Button>
    </div>
  )
}
