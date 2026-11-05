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
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand">
            {report.inputType === 'url' ? (
              <IconLink className="text-xl" />
            ) : (
              <IconImage className="text-xl" />
            )}
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">{report.name}</h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              Audit {report.id} · {formatDate(report.createdAt)}
            </p>
          </div>
        </div>
        <Badge className="bg-low-soft text-low" dot="bg-low">
          Analysis complete
        </Badge>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line-soft pt-4 sm:grid-cols-4">
        {Meta.map((item) => (
          <div key={item.label}>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
              {item.label}
            </dt>
            <dd className="mt-0.5 truncate text-sm font-medium text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>

      {report.summary ? (
        <div className="mt-4 rounded-lg border border-line bg-canvas px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
            AI summary
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">{report.summary}</p>
        </div>
      ) : null}

      <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-600">
        <IconSparkles />
        Findings are AI-assisted observations. Verify interactive and accessibility behavior in the
        browser before acting.
      </p>
    </div>
  )
}
