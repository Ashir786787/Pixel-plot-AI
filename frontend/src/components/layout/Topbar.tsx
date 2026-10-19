import { useLocation } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { IconMenu } from '@/components/ui/icons'

const titles: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Overview of your recent interface audits' },
  '/new': { title: 'New Audit', subtitle: 'Upload a screenshot to analyze' },
  '/history': { title: 'Audit History', subtitle: 'Browse and reopen previous reports' },
  '/settings': { title: 'Settings', subtitle: 'Provider status, privacy and project info' },
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { pathname } = useLocation()
  const meta = titles[pathname] ?? { title: 'Audit Report', subtitle: 'Evidence-linked findings' }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/85 px-4 backdrop-blur lg:px-8">
      <div className="flex items-center gap-3">
        <button
          className="focus-ring rounded-lg p-2 text-ink-soft hover:bg-canvas lg:hidden"
          onClick={onMenu}
          aria-label="Open navigation"
        >
          <IconMenu className="text-xl" />
        </button>
        <div>
          <h1 className="text-base font-semibold tracking-tight text-ink">{meta.title}</h1>
          <p className="hidden text-xs text-ink-soft sm:block">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Badge className="hidden bg-low-soft text-low sm:inline-flex" dot="bg-low">
          Provider ready
        </Badge>
        <div className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-xs font-semibold text-white">
            A
          </span>
          <span className="hidden text-xs font-medium text-ink sm:block">Ashir</span>
        </div>
      </div>
    </header>
  )
}
