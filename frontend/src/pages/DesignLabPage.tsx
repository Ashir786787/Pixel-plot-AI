import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RedesignPanel } from '@/components/report/RedesignPanel'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { IconArrowRight, IconFileText, IconFlask, IconPlus } from '@/components/ui/icons'
import { ApiError, generateRedesign, getAudit, getAudits } from '@/services/api'
import type { AuditReport, AuditSummary } from '@/types/audit'
import { formatDate } from '@/utils/formatters'

interface ReportResult {
  id: string
  report?: AuditReport
  error?: string
}

export function DesignLabPage() {
  const { showToast } = useToast()
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [reportResult, setReportResult] = useState<ReportResult | null>(null)
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [generating, setGenerating] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const completed = useMemo(
    () => audits.filter((audit) => audit.status === 'completed'),
    [audits],
  )

  useEffect(() => {
    let active = true
    getAudits()
      .then((list) => {
        if (!active) return
        setAudits(list)
        const ready = list.filter((audit) => audit.status === 'completed')
        setSelectedId((current) => {
          if (current && ready.some((audit) => audit.id === current)) return current
          return ready[0]?.id ?? ''
        })
      })
      .catch((caught) => {
        if (!active) return
        setListError(
          caught instanceof ApiError ? caught.message : 'Your analyses could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoadingList(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    if (!selectedId) return
    let active = true
    getAudit(selectedId)
      .then((value) => {
        if (active) setReportResult({ id: selectedId, report: value })
      })
      .catch((caught) => {
        if (!active) return
        setReportResult({
          id: selectedId,
          error:
            caught instanceof ApiError
              ? caught.message
              : 'The selected analysis could not be loaded.',
        })
      })
    return () => {
      active = false
    }
  }, [selectedId])

  // Tie the loaded report and its error to the selected analysis so switching
  // sources never shows stale content from a previous selection.
  const activeResult = reportResult?.id === selectedId ? reportResult : null
  const report = activeResult?.report ?? null
  const loadingReport = Boolean(selectedId) && activeResult === null
  const loadError = activeResult?.error

  async function handleGenerate() {
    if (!report || generating) return
    setGenerating(true)
    setActionError(undefined)
    try {
      const redesign = await generateRedesign(report.id)
      setReportResult({ id: report.id, report: { ...report, redesign } })
      showToast('Redesign specification is ready.')
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : 'The redesign specification could not be generated. Please try again.',
      )
    } finally {
      setGenerating(false)
    }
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
              <span className="flex h-10 w-10 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-500">
                <IconFlask className="text-lg" />
              </span>
              Design lab
              <Badge tone="info">Model-generated</Badge>
            </span>
          }
          subtitle="Generate a redesign direction from a completed analysis"
        />
        <CardBody className="space-y-5">
          <Alert tone="info" title="AI guidance, not a final design">
            The design lab uses the saved analysis and screenshot to propose tokens, per-area changes,
            and implementation steps. Review the output before using it. It is not a measured
            usability result, and it does not prove an issue is fixed.
          </Alert>

          {listError ? (
            <Alert tone="danger" title="Analyses could not be loaded">
              <p>{listError}</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => {
                  setLoadingList(true)
                  setListError(undefined)
                  setReloadKey((value) => value + 1)
                }}
              >
                Try again
              </Button>
            </Alert>
          ) : loadingList ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : completed.length === 0 ? (
            <EmptyState
              icon={<IconFileText />}
              title="Run an analysis first"
              description="The design lab needs a completed analysis as its source. Run an analysis, then generate a redesign specification here."
              action={
                <Link to="/new">
                  <Button icon={<IconPlus />}>New analysis</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
              <Select
                label="Source analysis"
                value={selectedId}
                onChange={(event) => {
                  setSelectedId(event.target.value)
                  setActionError(undefined)
                }}
                hint="The redesign is generated from the selected report and its stored screenshot."
              >
                {completed.map((audit) => (
                  <option key={audit.id} value={audit.id}>
                    {audit.name} · {formatDate(audit.createdAt)}
                  </option>
                ))}
              </Select>
              {report ? (
                <Link
                  to={`/audits/${report.id}`}
                  className="focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line bg-canvas px-3 text-sm font-medium text-ink transition-colors hover:bg-surface"
                >
                  Open report
                  <IconArrowRight className="text-sm" />
                </Link>
              ) : null}
            </div>
          )}
        </CardBody>
      </Card>

      {loadError ? (
        <Alert tone="danger" title="Analysis could not be loaded">
          {loadError}
        </Alert>
      ) : null}

      {actionError ? (
        <Alert tone="danger" title="Design lab action failed">
          {actionError}
        </Alert>
      ) : null}

      {loadingReport ? (
        <Card className="space-y-4 p-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
      ) : report ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-soft">Selected analysis</p>
                <p className="mt-1 text-base font-semibold text-ink">{report.name}</p>
                <p className="mt-1 text-xs text-ink-soft">
                  Score {report.score}/100 · {report.findingCount} findings · {report.viewport}
                </p>
              </div>
              <Badge tone={report.redesign ? 'success' : 'neutral'}>
                {report.redesign ? 'Specification saved' : 'No specification yet'}
              </Badge>
            </div>
          </Card>

          <RedesignPanel
            redesign={report.redesign}
            onGenerate={handleGenerate}
            generating={generating}
          />
        </div>
      ) : null}
    </div>
  )
}
