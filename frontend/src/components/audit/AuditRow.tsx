import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { IconArrowRight, IconImage, IconLink as IconLinkIcon } from '@/components/ui/icons'
import type { AuditSummary } from '@/types/audit'
import { formatRelativeTime, scoreTone } from '@/utils/formatters'

const statusStyles = {
  completed: { className: 'bg-low-soft text-low', label: 'Completed' },
  processing: { className: 'bg-brand-50 text-brand-200', label: 'Processing' },
  failed: { className: 'bg-critical-soft text-critical', label: 'Failed' },
}

const scoreText = {
  good: 'text-low',
  fair: 'text-medium',
  poor: 'text-critical',
}

export function AuditRow({ audit }: { audit: AuditSummary }) {
  const status = statusStyles[audit.status]

  return (
    <Link
      to={`/audits/${audit.id}`}
      className="focus-ring group flex min-h-16 items-center gap-3 rounded-control border border-line bg-surface/90 px-4 py-3.5 transition-all duration-200 ease-standard hover:-translate-y-0.5 hover:border-brand-500/50 hover:bg-surface-raised hover:shadow-card sm:gap-4"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-canvas text-ink-soft transition-colors group-hover:border-brand-500/30 group-hover:text-brand-600">
        {audit.inputType === 'url' ? <IconLinkIcon className="text-base" /> : <IconImage className="text-base" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{audit.name}</p>
        <p className="mt-0.5 truncate text-xs text-ink-soft">
          {formatRelativeTime(audit.createdAt)} · {audit.findingCount} findings
          {audit.criticalCount > 0 ? ` · ${audit.criticalCount} critical` : ''}
        </p>
      </div>

      <Badge className={status.className} dot="bg-current">
        {status.label}
      </Badge>

      <div className="w-11 shrink-0 text-right">
        <span className={`tabular text-base font-bold ${scoreText[scoreTone(audit.score)]}`}>
          {audit.status === 'failed' ? '—' : audit.score}
        </span>
      </div>

      <IconArrowRight className="text-base text-ink-faint transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-brand-600" />
    </Link>
  )
}
