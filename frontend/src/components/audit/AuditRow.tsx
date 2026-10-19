import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { IconArrowRight, IconImage, IconLink as IconLinkIcon } from '@/components/ui/icons'
import type { AuditSummary } from '@/types/audit'
import { formatRelativeTime, scoreTone } from '@/utils/formatters'

const statusStyles = {
  completed: { className: 'bg-low-soft text-low', label: 'Completed' },
  processing: { className: 'bg-brand-100 text-brand-600', label: 'Processing' },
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
      className="focus-ring group flex items-center gap-4 rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors hover:border-brand-500"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-soft">
        {audit.inputType === 'url' ? <IconLinkIcon className="text-base" /> : <IconImage className="text-base" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{audit.name}</p>
        <p className="mt-0.5 text-xs text-ink-soft">
          {formatRelativeTime(audit.createdAt)} · {audit.findingCount} findings
        </p>
      </div>

      <Badge className={status.className} dot="bg-current">
        {status.label}
      </Badge>

      <div className="w-10 text-right">
        <span className={`text-sm font-bold ${scoreText[scoreTone(audit.score)]}`}>
          {audit.status === 'failed' ? '—' : audit.score}
        </span>
      </div>

      <IconArrowRight className="text-base text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
    </Link>
  )
}
