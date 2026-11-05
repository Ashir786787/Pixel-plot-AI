import { Button } from '@/components/ui/Button'
import { IconDownload, IconLayers, IconTrash } from '@/components/ui/icons'

interface ExportActionsProps {
  onDelete: () => void
  deleting?: boolean
}

export function ExportActions({ onDelete, deleting = false }: ExportActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        icon={<IconLayers />}
        disabled
        title="Redesign specifications arrive in a later phase"
      >
        Generate redesign
      </Button>
      <Button
        variant="secondary"
        size="sm"
        icon={<IconDownload />}
        disabled
        title="PDF export arrives in a later phase"
      >
        Export PDF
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
