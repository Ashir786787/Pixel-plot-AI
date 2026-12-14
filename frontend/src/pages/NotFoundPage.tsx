import { Link, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { IconArrowRight, IconSearch } from '@/components/ui/icons'

export function NotFoundPage() {
  const { pathname } = useLocation()

  return (
    <Card className="page-panel mx-auto max-w-xl px-6 py-12 text-center">
      <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-brand-500/25 bg-brand-50 text-brand-600 shadow-glow">
        <IconSearch className="text-xl" />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-ink-faint">
        404 · Not found
      </p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">This page does not exist</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        No screen is registered for this address. It may have moved, or the module may not be part
        of this build.
      </p>
      <p className="mt-4 overflow-x-auto rounded-control border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink-soft">
        {pathname}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link to="/">
          <Button icon={<IconArrowRight />}>Back to overview</Button>
        </Link>
        <Link to="/history">
          <Button variant="secondary">View analysis history</Button>
        </Link>
      </div>
    </Card>
  )
}
