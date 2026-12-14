import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ComparisonResults, ComparisonSkeleton } from '@/components/compare/ComparisonResults'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  IconArrowRight,
  IconCheck,
  IconFileText,
  IconLink,
  IconPlus,
  IconTarget,
} from '@/components/ui/icons'
import { ApiError, captureCompetitor, getAudits } from '@/services/api'
import type { AuditComparison, AuditSummary } from '@/types/audit'
import { formatDate } from '@/utils/formatters'
import { validateUrl } from '@/utils/validation'

const COMPETITOR_PREFIX = 'Competitor · '

const viewports = [
  { id: 'desktop', label: 'Desktop · 1440 × 900' },
  { id: 'tablet', label: 'Tablet · 834 × 1112' },
  { id: 'mobile', label: 'Mobile · 390 × 844' },
]

const viewportSizes: Record<string, string> = {
  desktop: '1440 × 900',
  tablet: '834 × 1112',
  mobile: '390 × 844',
}

export function CompetitorPage() {
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string>()

  const [baseId, setBaseId] = useState('')
  const [url, setUrl] = useState('')
  const [viewport, setViewport] = useState('desktop')
  const [confirmed, setConfirmed] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<AuditComparison | null>(null)

  const ownedAnalyses = useMemo(
    () => audits.filter((audit) => audit.status === 'completed' && !audit.name.startsWith(COMPETITOR_PREFIX)),
    [audits],
  )

  useEffect(() => {
    let active = true
    getAudits()
      .then((list) => {
        if (!active) return
        setAudits(list)
        const ready = list.filter(
          (audit) => audit.status === 'completed' && !audit.name.startsWith(COMPETITOR_PREFIX),
        )
        setBaseId(ready[0]?.id ?? '')
      })
      .catch((caught) => {
        if (!active) return
        setLoadError(
          caught instanceof ApiError ? caught.message : 'Your analyses could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)

    if (!baseId) {
      setError('Choose one of your completed analyses as the baseline.')
      return
    }
    const trimmed = url.trim()
    const validation = validateUrl(trimmed)
    if (!validation.valid) {
      setError(validation.error)
      return
    }
    if (!confirmed) {
      setError('Confirm that the page is public and that you may review it.')
      return
    }

    setSubmitting(true)
    setResult(null)
    try {
      const comparison = await captureCompetitor({
        baseAuditId: baseId,
        url: trimmed,
        viewport: viewportSizes[viewport] ?? viewportSizes.desktop,
        authorizationConfirmed: confirmed,
      })
      setResult(comparison)
      setAudits(await getAudits())
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'The competitor page could not be captured. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    setResult(null)
    setError(undefined)
    setUrl('')
    setConfirmed(false)
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Link
        to="/compare"
        className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink"
      >
        <IconArrowRight className="rotate-180 text-sm" />
        Back to compare analyses
      </Link>

      <Card className="page-panel">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-500">
                <IconTarget className="text-lg" />
              </span>
              Competitor analysis
              <Badge tone="info">Heuristic</Badge>
            </span>
          }
          subtitle="Capture a competitor's public page and compare it with one of your completed analyses"
        />
        <CardBody className="space-y-5">
          <Alert tone="info" title="Same evidence rules as a normal analysis">
            The competitor page goes through the same public-URL safety checks, capture limits and
            validated vision review as your own pages. Only review sites you are permitted to
            inspect. Scores are heuristic estimates, not measured behaviour.
          </Alert>

          {loadError ? (
            <Alert tone="danger" title="Your analyses could not be loaded">
              {loadError}
            </Alert>
          ) : null}

          {!loading && ownedAnalyses.length === 0 ? (
            <EmptyState
              icon={<IconFileText />}
              title="Run your own analysis first"
              description="Competitor analysis needs one of your completed reports as the baseline. Analyse your page, then return here."
              action={
                <Link to="/new">
                  <Button icon={<IconPlus />}>New analysis</Button>
                </Link>
              }
            />
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div className="grid gap-4 md:grid-cols-2">
                <Select
                  label="Your analysis (baseline)"
                  value={baseId}
                  onChange={(event) => {
                    setBaseId(event.target.value)
                    setError(undefined)
                  }}
                  disabled={submitting || loading || ownedAnalyses.length === 0}
                  hint="Only completed analyses you own are listed."
                >
                  {ownedAnalyses.length === 0 ? <option value="">No completed analyses yet</option> : null}
                  {ownedAnalyses.map((audit) => (
                    <option key={audit.id} value={audit.id}>
                      {audit.name} · {formatDate(audit.createdAt)}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Capture viewport"
                  value={viewport}
                  onChange={(event) => setViewport(event.target.value)}
                  disabled={submitting}
                  hint="Use the same viewport as your baseline for a fair comparison."
                >
                  {viewports.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>

              <Input
                label="Competitor page URL"
                type="url"
                inputMode="url"
                autoComplete="url"
                placeholder="https://competitor.example/pricing"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value)
                  setError(undefined)
                }}
                startIcon={<IconLink />}
                disabled={submitting}
                hint="Public http/https pages only. Private, loopback and internal addresses are blocked."
              />

              <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line bg-canvas/60 px-3.5 py-3">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => {
                    setConfirmed(event.target.checked)
                    setError(undefined)
                  }}
                  disabled={submitting}
                  className="focus-ring mt-0.5 h-4 w-4 shrink-0 rounded border-line text-brand-500"
                />
                <span className="text-xs leading-relaxed text-ink-soft">
                  I confirm this page is publicly accessible and that I am permitted to review and
                  capture it for comparison.
                </span>
              </label>

              {error ? (
                <Alert tone="danger" title="Capture not started">
                  {error}
                </Alert>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-4">
                <Button
                  type="submit"
                  icon={<IconTarget />}
                  disabled={submitting || loading || ownedAnalyses.length === 0}
                >
                  {submitting ? 'Capturing & analysing…' : 'Capture & compare'}
                </Button>
                {result ? (
                  <Button type="button" variant="secondary" onClick={reset} disabled={submitting}>
                    Compare another page
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </CardBody>
      </Card>

      {submitting ? (
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500">
              <IconTarget className="text-lg motion-safe:animate-pulse" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Capturing the competitor page</p>
              <p className="text-xs text-ink-soft">
                Validating the URL, rendering it in a headless browser and reviewing the screenshot.
                Large pages can take a little while.
              </p>
            </div>
          </div>
          <ComparisonSkeleton />
        </Card>
      ) : null}

      {result ? (
        <div className="space-y-6">
          <Alert tone="success" title="Competitor page captured and compared">
            <p>
              {result.target.name.replace(COMPETITOR_PREFIX, '')} was captured and stored in your
              analysis history. The comparison below uses the same heuristic scoring as every report.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to={`/audits/${result.target.id}`}>
                <Button size="sm" variant="secondary" icon={<IconFileText />}>
                  Open competitor report
                </Button>
              </Link>
              <Link to={`/compare?base=${result.base.id}&target=${result.target.id}`}>
                <Button size="sm" variant="ghost" icon={<IconCheck />}>
                  Open in compare view
                </Button>
              </Link>
            </div>
          </Alert>

          <section className="grid gap-3 sm:grid-cols-2">
            <CompetitorEndCard label="Your analysis" end={result.base} accent="bg-ink-faint/70" />
            <CompetitorEndCard label="Competitor page" end={result.target} accent="bg-brand-500" />
          </section>

          <ComparisonResults comparison={result} />
        </div>
      ) : null}
    </div>
  )
}

function CompetitorEndCard({
  label,
  end,
  accent,
}: {
  label: string
  end: AuditComparison['base']
  accent: string
}) {
  return (
    <Card className="relative overflow-hidden p-4">
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-0.5 ${accent}`} />
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-ink">{end.name}</p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="tabular text-2xl font-bold text-ink">{end.score}</p>
          <p className="text-[11px] text-ink-faint">
            {end.findingCount} findings · {end.criticalCount} critical
          </p>
        </div>
        <Link
          to={`/audits/${end.id}`}
          className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50"
        >
          Open report
          <IconArrowRight className="text-xs" />
        </Link>
      </div>
    </Card>
  )
}
