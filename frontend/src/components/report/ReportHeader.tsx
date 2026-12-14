import { Badge } from '@/components/ui/Badge'
import { IconImage, IconLink, IconSparkles } from '@/components/ui/icons'
import type { AuditReport } from '@/types/audit'
import { formatDate } from '@/utils/formatters'

export function ReportHeader({ report }: { report: AuditReport }) {
  const Meta = [
    { label: 'Source', value: report.sourceLabel },
    { label: 'Viewport', value: report.viewport },
    { label: 'Provider', value: report.provider },
    { label: 'Prompt', value: report.promptVersion },
  ]

  return (
    <div className="page-panel p-5 lg:p-6">
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-600 shadow-glow">
            {report.inputType === 'url' ? (
              <IconLink className="text-xl" />
            ) : (
              <IconImage className="text-xl" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Analysis report
            </p>
            <h2 className="mt-1 truncate text-xl font-bold tracking-tight text-ink">
              {report.name}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
              <span className="font-mono text-[11px]">{report.id}</span>
              <span aria-hidden="true" className="text-ink-faint">
                ·
              </span>
              <span>{formatDate(report.createdAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="success" dot="bg-low">
            Complete
          </Badge>
          <Badge tone="info">{report.findingCount} findings</Badge>
          {report.criticalCount > 0 ? (
            <Badge tone="danger" dot="bg-critical">
              {report.criticalCount} critical
            </Badge>
          ) : null}
        </div>
      </div>

      <dl className="relative mt-5 grid grid-cols-2 gap-4 border-t border-line-soft pt-4 sm:grid-cols-4">
        {Meta.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
              {item.label}
            </dt>
            <dd className="mt-1 truncate text-sm font-medium text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>

      {report.summary ? (
        <div className="relative mt-4 rounded-control border border-line bg-canvas/80 px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
            <IconSparkles aria-hidden="true" className="text-brand-500" />
            AI summary
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{report.summary}</p>
        </div>
      ) : null}

      <p className="relative mt-4 flex items-start gap-2 rounded-control border border-brand-500/20 bg-brand-50 px-3 py-2.5 text-xs leading-relaxed text-brand-200">
        <IconSparkles aria-hidden="true" className="mt-0.5 shrink-0 text-brand-500" />
        Findings are AI-assisted observations. Verify interactive and accessibility behavior in the
        browser before acting.
      </p>
    </div>
  )
}
