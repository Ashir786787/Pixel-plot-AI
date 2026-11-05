import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuditRow } from '@/components/audit/AuditRow'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconAlert, IconArrowRight, IconGrid, IconPlus, IconSparkles } from '@/components/ui/icons'
import { ApiError, getAudits, getDashboardSummary } from '@/services/api'
import type { AuditSummary } from '@/types/audit'

interface Summary {
  totalAudits: number
  averageScore: number
  openFindings: number
  criticalFindings: number
}

export function DashboardPage() {
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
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
          caught instanceof ApiError
            ? caught.message
            : 'Dashboard data could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  return (
    <div className="space-y-6 animate-fade-in-up">
      <section className="relative overflow-hidden rounded-2xl bg-navy p-6 lg:p-8">
        <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-brand/20 blur-2xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100">
              <IconSparkles className="text-brand-500" />
              See the issues. Know the next move.
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-white lg:text-3xl">
              Welcome back, Ashir
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-navy-400">
              Review an interface with a vision model, get evidence-linked findings, and track every
              audit in one place.
            </p>
          </div>
          <Link to="/new" className="shrink-0">
            <Button size="lg" icon={<IconPlus />} className="w-full lg:w-auto">
              New Audit
            </Button>
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total audits" value={summary?.totalAudits} tone="text-ink" />
        <StatCard label="Average score" value={summary?.averageScore} tone="text-brand" />
        <StatCard label="Open findings" value={summary?.openFindings} tone="text-medium" />
        <StatCard label="Critical findings" value={summary?.criticalFindings} tone="text-critical" />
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
        <section>
          <Card>
            <CardHeader
              title="Recent audits"
              subtitle="Your latest interface reviews"
              action={
                <Link
                  to="/history"
                  className="focus-ring inline-flex items-center gap-1 rounded-md text-xs font-medium text-brand hover:text-brand-600"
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
                  title="No audits yet"
                  description="Upload your first screenshot to generate a structured UI/UX review."
                  action={
                    <Link to="/new">
                      <Button icon={<IconPlus />}>Start first audit</Button>
                    </Link>
                  }
                />
              ) : (
                audits.slice(0, 4).map((audit) => <AuditRow key={audit.id} audit={audit} />)
              )}
            </div>
          </Card>
        </section>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string
  value: number | undefined
  tone: string
}) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${tone}`}>{value ?? '—'}</p>
    </Card>
  )
}

function SkeletonRows() {
  return (
    <div className="space-y-2.5">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 rounded-xl border border-line px-4 py-4">
          <span className="h-9 w-9 animate-pulse rounded-lg bg-line-soft" />
          <div className="flex-1 space-y-2">
            <span className="block h-3 w-1/3 animate-pulse rounded bg-line-soft" />
            <span className="block h-2.5 w-1/5 animate-pulse rounded bg-line-soft" />
          </div>
          <IconAlert className="text-lg text-line" />
        </div>
      ))}
    </div>
  )
}
