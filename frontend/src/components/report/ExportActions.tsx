import { Button } from '@/components/ui/Button'
import { IconDownload, IconLayers, IconTrash } from '@/components/ui/icons'

export function ExportActions() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" icon={<IconLayers />}>
        Generate redesign
      </Button>
      <Button variant="secondary" size="sm" icon={<IconDownload />}>
        Export PDF
      </Button>
      <Button variant="danger" size="sm" icon={<IconTrash />}>
        Delete
      </Button>
    </div>
  )
}
