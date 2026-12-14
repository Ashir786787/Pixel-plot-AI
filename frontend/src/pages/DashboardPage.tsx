import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AuditRow } from '@/components/audit/AuditRow'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  IconAlert,
  IconArrowRight,
  IconChart,
  IconCheck,
  IconFileText,
  IconFolder,
  IconGrid,
  IconPlus,
  IconSparkles,
} from '@/components/ui/icons'
import { ApiError, getAudits, getDashboardSummary, type DashboardSummary } from '@/services/api'
import type { AuditSummary } from '@/types/audit'
import { cn } from '@/utils/cn'
import { formatDate, scoreTone } from '@/utils/formatters'

const barTone = {
  good: 'bg-low',
  fair: 'bg-medium',
  poor: 'bg-critical',
}

const scoreText = {
  good: 'text-low',
  fair: 'text-medium',
  poor: 'text-critical',
}

export function DashboardPage() {
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getAudits(), getDashboardSummary()])
      .then(([list, stats]) => {
        if (!active) return
        setAudits(list)
        setSummary(stats)
      })
      .catch((caught) => {
        if (!active) return
        setError(
          caught instanceof ApiError ? caught.message : 'Dashboard data could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const completed = useMemo(
    () => audits.filter((audit) => audit.status === 'completed'),
    [audits],
  )
  const trend = useMemo(() => completed.slice(0, 8).reverse(), [completed])
  const openFindings = summary?.openFindings ?? 0
  const criticalFindings = summary?.criticalFindings ?? 0

  return (
    <div className="space-y-6 animate-fade-in-up">
      <section className="page-panel p-6 lg:p-8">
        <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/25 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-200">
              <IconSparkles className="text-brand-500" />
              Local workspace · Analyze. Understand. Improve. Verify.
            </span>
            <h2 className="mt-5 text-3xl font-bold tracking-tight text-ink lg:text-4xl">
              Welcome to <span className="text-brand-600">Pixel Plot</span>
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-soft">
              Review an interface from a screenshot or public URL, get evidence-linked findings, and
              keep every analysis in one workspace. Projects, multi-viewport capture and performance
              metrics are still in progress, and unavailable modules say so explicitly.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link to="/new">
                <Button size="lg" icon={<IconPlus />} className="w-full sm:w-auto">
                  New analysis
                </Button>
              </Link>
              <Link to="/reports">
                <Button
                  size="lg"
                  variant="secondary"
                  icon={<IconFileText />}
                  className="w-full sm:w-auto"
                >
                  View reports
                </Button>
              </Link>
            </div>
          </div>

          <div className="w-full shrink-0 rounded-card border border-line bg-canvas/70 p-4 shadow-card ring-1 ring-inset ring-white/5 backdrop-blur-sm lg:max-w-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Workspace snapshot
              </p>
              <Badge tone="brand" dot="bg-brand-500">
                Live
              </Badge>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3">
              <SnapshotStat label="Analyses" value={summary?.totalAudits} loading={loading} />
              <SnapshotStat label="Avg score" value={completed.length > 0 ? summary?.averageScore : undefined} loading={loading} />
              <SnapshotStat label="Open" value={summary?.openFindings} loading={loading} />
            </dl>
            <p className="mt-4 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-ink-soft">
              Scores are heuristic estimates. Resolved and ignored findings are excluded from the
              open count.
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total analyses"
          value={summary?.totalAudits}
          loading={loading}
          tone="text-ink"
          icon={<IconGrid />}
          accent="bg-brand-500"
        />
        <StatCard
          label="Average score"
          value={completed.length > 0 ? summary?.averageScore : undefined}
          loading={loading}
          tone="text-brand-600"
          hint="Heuristic, completed only"
          icon={<IconChart />}
          accent="bg-blue"
        />
        <StatCard
          label="Completed analyses"
          value={loading ? undefined : completed.length}
          loading={loading}
          tone="text-low"
          hint="Ready to reopen"
          icon={<IconCheck />}
          accent="bg-low"
        />
        <ProjectsSummaryCard />
      </section>

      {error ? (
        <Card className="p-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-critical-soft text-critical">
            <IconAlert className="text-xl" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">Could not load the dashboard</h2>
          <p className="mt-2 text-sm text-ink-soft">{error}</p>
          <Button
            className="mt-5"
            onClick={() => {
              setLoading(true)
              setError(undefined)
              setReloadKey((value) => value + 1)
            }}
          >
            Try again
          </Button>
        </Card>
      ) : (
        <>
          <section>
            <Card>
              <CardHeader
                title="Recent analyses"
                subtitle="Your latest interface reviews"
                action={
                  <Link
                    to="/history"
                    className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-500"
                  >
                    View all <IconArrowRight className="text-sm" />
                  </Link>
                }
              />
              <div className="space-y-2.5 p-4">
                {loading ? (
                  <SkeletonRows />
                ) : audits.length === 0 ? (
                  <EmptyState
                    icon={<IconGrid />}
                    title="No analyses yet"
                    description="Upload a screenshot or capture a public URL to generate your first structured review."
                    action={
                      <Link to="/new">
                        <Button icon={<IconPlus />}>Start first analysis</Button>
                      </Link>
                    }
                  />
                ) : (
                  audits.slice(0, 4).map((audit) => <AuditRow key={audit.id} audit={audit} />)
                )}
              </div>
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Score trend"
                subtitle="Completed analyses, oldest to newest"
                action={<Badge tone="neutral">Heuristic</Badge>}
              />
              <div className="p-5">
                {loading ? (
                  <Skeleton className="h-40 w-full rounded-control" />
                ) : trend.length >= 2 ? (
                  <ScoreTrend audits={trend} />
                ) : (
                  <div className="flex flex-col items-center px-4 py-8 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                      <IconChart />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-ink">
                      {completed.length === 1
                        ? 'One completed analysis is not a trend'
                        : 'Trend appears after two completed analyses'}
                    </p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-soft">
                      Scores from completed analyses are plotted here once at least two exist.
                      Values are the heuristic audit score, not measured user behavior.
                    </p>
                  </div>
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Open findings"
                subtitle="Resolved and ignored are excluded; acknowledged still counts"
              />
              <div className="p-5">
                {loading ? (
                  <Skeleton className="h-40 w-full rounded-control" />
                ) : openFindings > 0 ? (
                  <div className="space-y-4">
                    <SeverityBar
                      label="Critical"
                      value={criticalFindings}
                      total={openFindings}
                      barClassName="bg-critical"
                      valueClassName="text-critical"
                    />
                    <SeverityBar
                      label="Other open"
                      value={openFindings - criticalFindings}
                      total={openFindings}
                      barClassName="bg-medium"
                      valueClassName="text-medium"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                      <p className="text-xs text-ink-soft">
                        {openFindings} open finding{openFindings === 1 ? '' : 's'} across{' '}
                        {completed.length} completed{' '}
                        {completed.length === 1 ? 'analysis' : 'analyses'}.
                      </p>
                      <Link
                        to="/history"
                        className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-500"
                      >
                        Review analyses <IconArrowRight className="text-sm" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center px-4 py-8 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-low-soft text-low">
                      <IconCheck />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-ink">No open findings</p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-soft">
                      {summary && summary.totalAudits > 0
                        ? 'Every finding is resolved or ignored, or no completed analysis produced findings.'
                        : 'Findings appear here after your first completed analysis.'}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  tone,
  hint,
  icon,
  accent,
  loading = false,
}: {
  label: string
  value: number | undefined
  tone: string
  hint?: string
  icon: ReactNode
  accent: string
  loading?: boolean
}) {
  return (
    <Card className="card-interactive group relative overflow-hidden p-4">
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-0.5', accent)} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-soft">{label}</p>
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-line bg-canvas text-base text-ink-faint transition-colors duration-200 group-hover:border-brand-500/30 group-hover:text-brand-600"
        >
          {icon}
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-2.5 h-7 w-14" />
      ) : (
        <p className={cn('tabular mt-2 text-2xl font-bold tracking-tight', tone)}>{value ?? '—'}</p>
      )}
      {hint ? <p className="mt-1 text-[11px] text-ink-faint">{hint}</p> : null}
    </Card>
  )
}

function SnapshotStat({
  label,
  value,
  loading = false,
}: {
  label: string
  value: number | undefined
  loading?: boolean
}) {
  return (
    <div>
      <dt className="text-[11px] text-ink-soft">{label}</dt>
      {loading ? (
        <Skeleton className="mt-2 h-6 w-10" />
      ) : (
        <dd className="tabular mt-1 text-xl font-bold text-ink">{value ?? '—'}</dd>
      )}
    </div>
  )
}

function ProjectsSummaryCard() {
  return (
    <Card className="card-interactive flex flex-col justify-between p-4">
      <div>
        <p className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
          <IconFolder aria-hidden="true" className="text-ink-faint" />
          Projects
        </p>
        <p className="mt-2 text-sm font-semibold text-ink">Not available yet</p>
        <p className="mt-1 text-[11px] text-ink-faint">No project entity in this build</p>
      </div>
      <Link
        to="/projects"
        className="focus-ring mt-2 inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-500"
      >
        Details <IconArrowRight className="text-sm" />
      </Link>
    </Card>
  )
}

function ScoreTrend({ audits }: { audits: AuditSummary[] }) {
  const first = audits[0]
  const last = audits[audits.length - 1]

  return (
    <figure>
      <figcaption className="sr-only">
        Audit score trend across {audits.length} completed analyses, from {formatDate(first.createdAt)}{' '}
        to {formatDate(last.createdAt)}.
      </figcaption>
      <div aria-hidden="true" className="flex items-end gap-2 sm:gap-3">
        {audits.map((audit) => (
          <div key={audit.id} className="group flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className={cn('tabular text-[11px] font-semibold', scoreText[scoreTone(audit.score)])}>
              {audit.score}
            </span>
            <div
              className="flex h-24 w-full items-end overflow-hidden rounded-sm bg-canvas sm:h-28"
              title={`${audit.name}: ${audit.score}/100`}
            >
              <div
                className={cn(
                  'w-full rounded-sm transition-opacity duration-200 group-hover:opacity-80',
                  barTone[scoreTone(audit.score)],
                )}
                style={{ height: `${Math.max(4, audit.score)}%` }}
              />
            </div>
            <span className="w-full truncate text-center text-[11px] text-ink-faint">
              {shortDate(audit.createdAt)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">
        {audits.length} completed analyses from {formatDate(first.createdAt)} to{' '}
        {formatDate(last.createdAt)}. Scores use the heuristic Pixel Plot audit model — not measured
        user behavior.
      </p>
      <ol className="sr-only">
        {audits.map((audit) => (
          <li key={audit.id}>
            {audit.name}: {audit.score} on {formatDate(audit.createdAt)}
          </li>
        ))}
      </ol>
    </figure>
  )
}

function SeverityBar({
  label,
  value,
  total,
  barClassName,
  valueClassName,
}: {
  label: string
  value: number
  total: number
  barClassName: string
  valueClassName: string
}) {
  const width = total > 0 ? Math.round((value / total) * 100) : 0

  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink-soft">{label}</span>
        <span className={cn('tabular font-semibold', valueClassName)}>{value}</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label}: ${value} of ${total} open findings`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas"
      >
        <div className={cn('h-full rounded-full', barClassName)} style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function SkeletonRows() {
  return (
    <div className="space-y-2.5">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 rounded-control border border-line px-4 py-4">
          <Skeleton className="h-9 w-9" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-1/5" />
          </div>
          <Skeleton className="h-5 w-5 rounded-full" />
        </div>
      ))}
    </div>
  )
}
