import type { ReactNode } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconFileText,
  IconPlus,
  IconTarget,
} from '@/components/ui/icons'
import type { AuditComparison, ComparisonFinding } from '@/types/audit'
import { cn } from '@/utils/cn'
import { categoryLabel } from '@/utils/formatters'

/**
 * Shared comparison rendering used by both the saved-analysis comparison and
 * competitor capture. All numbers are heuristic estimates, never measurements.
 */
export function ComparisonResults({ comparison }: { comparison: AuditComparison }) {
  return (
    <>
      {!comparison.comparable ? (
        <Alert tone="warning" title="These analyses used different conditions">
          <ul className="list-inside list-disc space-y-1">
            {comparison.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Alert>
      ) : (
        <Alert tone="info">
          {comparison.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </Alert>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DeltaCard
          label="Overall score"
          value={comparison.scoreDelta}
          suffix="pts"
          icon={<IconTarget />}
          accent="bg-brand-500"
        />
        <DeltaCard
          label="Findings"
          value={comparison.findingDelta}
          invert
          icon={<IconFileText />}
          accent="bg-blue"
        />
        <DeltaCard
          label="Critical findings"
          value={comparison.criticalDelta}
          invert
          icon={<IconAlert />}
          accent="bg-critical"
        />
        <ComparisonStat
          label="Persistent findings"
          value={comparison.persistentCount}
          hint="Matched by title and category"
          icon={<IconCheck />}
          accent="bg-medium"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Category movement"
            subtitle="Before → after, higher is better"
            action={<BarsLegend />}
          />
          <CardBody className="space-y-3">
            {comparison.categoryDeltas.map((item) => (
              <div key={item.category}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate font-medium text-ink-soft">{item.label}</span>
                  <span className="tabular flex shrink-0 items-center gap-2 text-ink">
                    <span className="text-ink-faint">{item.baseScore}</span>
                    <IconArrowRight className="text-xs text-ink-faint" />
                    <span className="font-semibold">{item.targetScore}</span>
                    <DeltaValue value={item.delta} suffix="pts" />
                  </span>
                </div>
                <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-ink-faint/70"
                      style={{ width: `${item.baseScore}%` }}
                    />
                  </div>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${item.targetScore}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Finding changes"
            subtitle="Titles that appear on only one side of the comparison"
          />
          <CardBody className="space-y-4">
            <FindingChangeList
              title="New in the later analysis"
              icon={<IconPlus className="text-critical" />}
              findings={comparison.addedFindings}
            />
            <FindingChangeList
              title="No longer detected"
              icon={<IconCheck className="text-low" />}
              findings={comparison.resolvedFindings}
            />
          </CardBody>
        </Card>
      </section>

      <Card className="p-4 text-xs leading-relaxed text-ink-soft">
        A change means the second analysis produced a different finding set. It does not prove that
        an issue was fixed in the product, and user-marked review statuses are not treated as
        verification. Scores are heuristic estimates, not measured behaviour.
      </Card>
    </>
  )
}

function DeltaCard({
  label,
  value,
  suffix,
  invert = false,
  icon,
  accent,
}: {
  label: string
  value: number
  suffix?: string
  invert?: boolean
  icon: ReactNode
  accent: string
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
      <div className="mt-2 flex items-baseline gap-1.5">
        <DeltaValue value={value} suffix={suffix} invert={invert} large />
      </div>
      <p className="mt-1 text-[11px] text-ink-faint">
        {value === 0 ? 'No change' : invert ? 'Fewer is better' : 'Higher is better'}
      </p>
    </Card>
  )
}

function ComparisonStat({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string
  value: number
  hint: string
  icon: ReactNode
  accent: string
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
      <p className="tabular mt-2 text-2xl font-bold text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-ink-faint">{hint}</p>
    </Card>
  )
}

function BarsLegend() {
  return (
    <span className="flex items-center gap-3 text-[10px] font-medium text-ink-faint">
      <span className="flex items-center gap-1">
        <span aria-hidden="true" className="h-1.5 w-3 rounded-full bg-ink-faint/70" />
        Before
      </span>
      <span className="flex items-center gap-1">
        <span aria-hidden="true" className="h-1.5 w-3 rounded-full bg-brand-500" />
        After
      </span>
    </span>
  )
}

function DeltaValue({
  value,
  suffix,
  invert = false,
  large = false,
}: {
  value: number
  suffix?: string
  invert?: boolean
  large?: boolean
}) {
  const good = invert ? value < 0 : value > 0
  const tone =
    value === 0
      ? 'text-ink-soft'
      : good
        ? 'text-low'
        : invert
          ? 'text-critical'
          : 'text-medium'
  const prefix = value > 0 ? '+' : ''

  return (
    <span className={cn('tabular font-bold', tone, large ? 'text-2xl' : 'text-xs')}>
      {prefix}
      {value}
      {suffix ? <span className="ml-0.5 text-[0.7em] font-medium">{suffix}</span> : null}
    </span>
  )
}

function FindingChangeList({
  title,
  icon,
  findings,
}: {
  title: string
  icon: ReactNode
  findings: ComparisonFinding[]
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
        {icon}
        {title}
      </p>
      {findings.length === 0 ? (
        <p className="mt-2 text-xs text-ink-faint">None detected.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {findings.map((finding, index) => (
            <li
              key={`${finding.title}-${index}`}
              className="rounded-control border border-line bg-canvas px-3 py-2"
            >
              <p className="text-sm font-medium text-ink">{finding.title}</p>
              <p className="mt-0.5 text-[11px] text-ink-soft">
                {categoryLabel(finding.category)} · {finding.severity} · priority {finding.priority}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ComparisonSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-24 rounded-card" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-card" />
        <Skeleton className="h-80 rounded-card" />
      </div>
    </div>
  )
}
