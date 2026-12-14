import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ComparisonResults, ComparisonSkeleton } from '@/components/compare/ComparisonResults'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Select'
import {
  IconAlert,
  IconArrowRight,
  IconCompare,
  IconFileText,
} from '@/components/ui/icons'
import { ApiError, getAudits, getAuditComparison } from '@/services/api'
import type { AuditComparison, AuditSummary } from '@/types/audit'
import { formatDate } from '@/utils/formatters'

export function ComparePage() {
  const [searchParams] = useSearchParams()
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [baseId, setBaseId] = useState('')
  const [targetId, setTargetId] = useState('')
  const [comparison, setComparison] = useState<AuditComparison | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [reloadKey, setReloadKey] = useState(0)

  const completed = useMemo(
    () => audits.filter((audit) => audit.status === 'completed'),
    [audits],
  )
  const activeComparison =
    comparison?.base.id === baseId && comparison.target.id === targetId ? comparison : null
  const comparisonLoading =
    Boolean(baseId && targetId && baseId !== targetId) && !activeComparison && !error

  useEffect(() => {
    let active = true
    getAudits()
      .then((list) => {
        if (!active) return
        setAudits(list)
        const ready = list.filter((audit) => audit.status === 'completed')
        const requestedTarget = searchParams.get('target')
        const nextTarget =
          requestedTarget && ready.some((audit) => audit.id === requestedTarget)
            ? requestedTarget
            : (ready[0]?.id ?? '')
        const requestedBase = searchParams.get('base')
        const nextBase =
          requestedBase &&
          requestedBase !== nextTarget &&
          ready.some((audit) => audit.id === requestedBase)
            ? requestedBase
            : (ready.find((audit) => audit.id !== nextTarget)?.id ?? '')
        setTargetId(nextTarget)
        setBaseId(nextBase)
      })
      .catch((caught) => {
        if (!active) return
        setError(caught instanceof ApiError ? caught.message : 'Analyses could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey, searchParams])

  useEffect(() => {
    if (!baseId || !targetId || baseId === targetId) return
    let active = true
    getAuditComparison(baseId, targetId)
      .then((value) => {
        if (active) setComparison(value)
      })
      .catch((caught) => {
        if (!active) return
        setComparison(null)
        setError(caught instanceof ApiError ? caught.message : 'The comparison could not be built.')
      })
    return () => {
      active = false
    }
  }, [baseId, targetId])

  function swap() {
    setError(undefined)
    setBaseId(targetId)
    setTargetId(baseId)
  }

  function selectBase(id: string) {
    setError(undefined)
    setBaseId(id)
  }

  function selectTarget(id: string) {
    setError(undefined)
    setTargetId(id)
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Link
        to="/history"
        className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink"
      >
        <IconArrowRight className="rotate-180 text-sm" />
        Back to analysis history
      </Link>

      <Card className="page-panel">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-500">
                <IconCompare className="text-base" />
              </span>
              Compare analyses
            </span>
          }
          subtitle="See what changed between two completed reviews"
          action={<Badge tone="info">Heuristic</Badge>}
        />
        <CardBody className="relative space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <Select
              label="Before"
              value={baseId}
              onChange={(event) => selectBase(event.target.value)}
              disabled={completed.length < 2}
            >
              <option value="">Select an analysis</option>
              {completed.map((audit) => (
                <option key={audit.id} value={audit.id} disabled={audit.id === targetId}>
                  {audit.name} Â· {formatDate(audit.createdAt)}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={swap}
              disabled={!baseId || !targetId}
              aria-label="Swap before and after analyses"
              className="min-h-11 justify-self-center"
            >
              <IconCompare />
              <span className="sr-only sm:not-sr-only">Swap</span>
            </Button>
            <Select
              label="After"
              value={targetId}
              onChange={(event) => selectTarget(event.target.value)}
              disabled={completed.length < 2}
            >
              <option value="">Select an analysis</option>
              {completed.map((audit) => (
                <option key={audit.id} value={audit.id} disabled={audit.id === baseId}>
                  {audit.name} Â· {formatDate(audit.createdAt)}
                </option>
              ))}
            </Select>
          </div>

          {!loading && completed.length < 2 ? (
            <Alert tone="info" title="Two completed analyses are needed">
              Run a second analysis on the same interface, then return here. A single report cannot
              show a change over time.
            </Alert>
          ) : null}
        </CardBody>
      </Card>

      {error ? (
        <Card className="p-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-critical-soft text-critical">
            <IconAlert className="text-xl" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">Comparison unavailable</h2>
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
      ) : loading || comparisonLoading ? (
        <ComparisonSkeleton />
      ) : activeComparison ? (
        <ComparisonResults comparison={activeComparison} />
      ) : completed.length >= 2 ? (
        <EmptyState
          icon={<IconCompare />}
          title="Choose two analyses"
          description="Pick a before and an after analysis to see how the report changed."
          action={
            <Link to="/history">
              <Button variant="secondary" icon={<IconFileText />}>
                Browse history
              </Button>
            </Link>
          }
        />
      ) : null}
    </div>
  )
}

