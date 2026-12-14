import { Link, useParams } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { IconArrowRight, IconClock, IconFileText, IconPlus } from '@/components/ui/icons'
import { MODULE_STATUS_LABELS, getModule } from '@/config/modules'
import { NotFoundPage } from '@/pages/NotFoundPage'

export function ModulePage() {
  const { moduleId } = useParams<{ moduleId: string }>()
  const module = getModule(moduleId)

  if (!module) return <NotFoundPage />

  const Icon = module.icon
  const isReportOnly = module.status === 'report-only'

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Link
        to="/"
        className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink"
      >
        <IconArrowRight className="rotate-180 text-sm" />
        Back to overview
      </Link>

      <Card className="page-panel">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-500">
                <Icon className="text-lg" />
              </span>
              {module.label}
              <Badge tone={isReportOnly ? 'info' : 'warning'}>
                {MODULE_STATUS_LABELS[module.status]}
              </Badge>
            </span>
          }
          subtitle={module.summary}
        />
        <CardBody className="space-y-5">
          <Alert
            tone={isReportOnly ? 'info' : 'warning'}
            title={
              isReportOnly
                ? 'Available inside analysis reports — not as a standalone workspace yet'
                : 'This module is not fully available yet'
            }
          >
            This page reports the real state of the module. It does not run checks, simulate
            results, or contain placeholder controls.
          </Alert>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-card border border-line bg-canvas/40 p-4">
              <h3 className="text-sm font-semibold text-ink">What works today</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{module.availableToday}</p>
            </section>
            <section className="rounded-card border border-line bg-canvas/40 p-4">
              <h3 className="text-sm font-semibold text-ink">What is missing</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{module.dependency}</p>
            </section>
          </div>

          <div className="rounded-control border border-dashed border-line px-4 py-3 text-xs leading-relaxed text-ink-soft">
            <span className="font-semibold text-ink">Roadmap: </span>
            {module.stage}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-line-soft pt-5">
            <Link to="/new">
              <Button icon={<IconPlus />}>New analysis</Button>
            </Link>
            <Link to="/history">
              <Button variant="secondary" icon={<IconClock />}>
                Analysis history
              </Button>
            </Link>
            <Link to="/reports">
              <Button variant="ghost" icon={<IconFileText />}>
                Reports
              </Button>
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
