import { Button } from '@/components/ui/Button'
import { IconDownload, IconLayers, IconTrash } from '@/components/ui/icons'

interface ExportActionsProps {
  onDelete: () => void
  deleting?: boolean
  onGenerateRedesign: () => void
  onExportPdf: () => void
  generatingRedesign?: boolean
  exportingPdf?: boolean
  hasRedesign?: boolean
}

export function ExportActions({
  onDelete,
  deleting = false,
  onGenerateRedesign,
  onExportPdf,
  generatingRedesign = false,
  exportingPdf = false,
  hasRedesign = false,
}: ExportActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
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
