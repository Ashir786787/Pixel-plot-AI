import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuditRow } from '@/components/audit/AuditRow'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconAlert, IconClock, IconGrid, IconPlus, IconSearch } from '@/components/ui/icons'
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
      <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-ink-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search audits"
            className="focus-ring h-10 w-full rounded-lg border border-line bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-ink-faint"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusFilters.map((option) => (
            <button
              key={option.id}
              onClick={() => setStatus(option.id)}
              className={cn(
                'focus-ring rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                status === option.id
                  ? 'border-brand bg-brand-50 text-brand-600'
                  : 'border-line bg-surface text-ink-soft hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Card>

      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl border border-line bg-surface" />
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
          title="No matching audits"
          description="Adjust your search or start a new audit to build up your review history."
          action={
            <Link to="/new">
              <Button icon={<IconPlus />}>New audit</Button>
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
    <div className="flex items-center gap-2 rounded-xl border border-dashed border-line px-4 py-3 text-xs text-ink-soft">
      <IconGrid className="text-base text-ink-faint" />
      Audit history persists in the local SQLite database; PostgreSQL migration is planned only if needed.
    </div>
  )
}
