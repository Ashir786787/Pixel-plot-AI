import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import {
  IconCheck,
  IconChevron,
  IconCode,
  IconEye,
  IconShield,
  IconSparkles,
} from '@/components/ui/icons'
import { categoryLabel, severityStyles } from '@/utils/formatters'
import { priorityScore, type Finding } from '@/types/audit'
import { cn } from '@/utils/cn'

export function FindingCard({ finding }: { finding: Finding }) {
  const [open, setOpen] = useState(false)
  const style = severityStyles[finding.severity]
  const priority = priorityScore(finding)

  return (
    <article className="card overflow-hidden">
      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={style.badge} dot={style.dot}>
              {finding.severity}
            </Badge>
            <span className="text-xs font-medium text-ink-soft">
              {categoryLabel(finding.category)}
            </span>
          </div>
          <h3 className="mt-2 text-[15px] font-semibold leading-snug text-ink">
            {finding.title}
          </h3>
        </div>
        <div className="flex items-center gap-3 sm:flex-col sm:items-end">
          <div className="text-right">
            <p className="text-lg font-bold leading-none text-ink">{priority}</p>
            <p className="text-[11px] text-ink-faint">priority</p>
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-line-soft px-5 py-4">
        <Section icon={<IconEye />} label="Evidence">
          {finding.evidence}
        </Section>
        <Section icon={<IconCheck />} label="Recommendation">
          {finding.recommendation}
        </Section>
      </div>

      {open ? (
        <div className="space-y-3 border-t border-line-soft bg-canvas px-5 py-4">
          <div className="grid grid-cols-3 gap-3">
            <Metric label="Impact" value={finding.impact} />
            <Metric label="Confidence" value={finding.confidence} />
            <Metric label="Reach" value={finding.reach} />
          </div>
          {finding.implementation ? (
            <Section icon={<IconCode />} label="Suggested implementation">
              <code className="mt-1 block overflow-x-auto rounded-lg bg-navy px-3 py-2 text-xs text-brand-100">
                {finding.implementation}
              </code>
            </Section>
          ) : null}
          {finding.limitations ? (
            <Section icon={<IconShield />} label="Limitations">
              {finding.limitations}
            </Section>
          ) : null}
        </div>
      ) : null}

      <button
        onClick={() => setOpen((value) => !value)}
        className="focus-ring flex w-full items-center justify-center gap-1.5 border-t border-line-soft py-2.5 text-xs font-medium text-brand hover:bg-brand-50"
      >
        <IconSparkles className="text-sm" />
        {open ? 'Hide detail' : 'Why this matters'}
        <IconChevron className={cn('text-sm transition-transform', open && 'rotate-180')} />
      </button>
    </article>
  )
}

function Section({
  icon,
  label,
  children,
}: {
  icon: ReactNode
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
        <span className="text-brand">{icon}</span>
        {label}
      </p>
      <div className="mt-1 text-sm leading-relaxed text-ink">{children}</div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2">
      <p className="text-sm font-semibold text-ink">
        {value}
        <span className="text-xs font-normal text-ink-faint">/5</span>
      </p>
      <p className="text-[11px] text-ink-soft">{label}</p>
    </div>
  )
}
