import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuditRow } from '@/components/audit/AuditRow'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  IconAlert,
  IconArrowRight,
  IconClock,
  IconGrid,
  IconPlus,
  IconSearch,
} from '@/components/ui/icons'
import { ApiError, getAudits } from '@/services/api'
import type { AuditStatus, AuditSummary } from '@/types/audit'
import { cn } from '@/utils/cn'

type StatusFilter = 'all' | AuditStatus

const statusFilters: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'completed', label: 'Completed' },
  { id: 'processing', label: 'Processing' },
  { id: 'failed', label: 'Failed' },
]

export function HistoryPage() {
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getAudits()
      .then((list) => {
        if (!active) return
        setAudits(list)
      })
      .catch((caught) => {
        if (!active) return
        setError(
          caught instanceof ApiError ? caught.message : 'Audit history could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const filtered = useMemo(
    () =>
      audits.filter((audit) => {
        const matchesQuery = audit.name.toLowerCase().includes(query.toLowerCase().trim())
        const matchesStatus = status === 'all' || audit.status === status
        return matchesQuery && matchesStatus
      }),
    [audits, query, status],
  )

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Card className="page-panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Input
            type="search"
            aria-label="Search analyses"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search analyses"
            startIcon={<IconSearch />}
            wrapperClassName="w-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusFilters.map((option) => (
            <button
              key={option.id}
              onClick={() => setStatus(option.id)}
              aria-pressed={status === option.id}
              className={cn(
                'focus-ring inline-flex min-h-10 items-center rounded-control border px-3.5 py-2 text-xs font-medium transition-all duration-200 ease-standard',
                status === option.id
                  ? 'border-brand-500/60 bg-brand-50 text-brand-200 shadow-[inset_0_1px_0_rgba(196,181,253,0.08)]'
                  : 'border-line bg-surface text-ink-soft hover:border-brand-500/30 hover:bg-surface-raised hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
          <Badge tone="neutral" className="hidden tabular sm:inline-flex">
            {filtered.length} shown
          </Badge>
          <Link to="/new" className="hidden sm:block">
            <Button size="sm" icon={<IconPlus />}>
              New analysis
            </Button>
          </Link>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4 rounded-control border border-line bg-surface px-4 py-4">
              <Skeleton className="h-9 w-9" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-2.5 w-1/5" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <Card className="p-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-critical-soft text-critical">
            <IconAlert className="text-xl" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">Could not load history</h2>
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
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IconClock />}
          title="No matching analyses"
          description="Adjust your search or start a new analysis to build up your review history."
          action={
            <Link to="/new">
              <Button icon={<IconPlus />}>New analysis</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          <p className="text-xs text-ink-soft">
            {filtered.length} audit{filtered.length === 1 ? '' : 's'}
          </p>
          {filtered.map((audit) => (
            <AuditRow key={audit.id} audit={audit} />
          ))}
        </div>
      )}

      <EmptyHint />
    </div>
  )
}

function EmptyHint() {
  return (
    <div className="flex flex-col gap-2 rounded-control border border-dashed border-line px-4 py-3 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-start gap-2 leading-relaxed">
        <IconGrid aria-hidden="true" className="mt-0.5 shrink-0 text-base text-ink-faint" />
        <span>
          Analysis history is stored in the local SQLite database. Select two completed analyses
          to see what changed. Project workspaces arrive in a later stage.
        </span>
      </span>
      <Link
        to="/compare"
        className="focus-ring inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2 font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-500"
      >
        Compare analyses <IconArrowRight className="text-sm" />
      </Link>
    </div>
  )
}
