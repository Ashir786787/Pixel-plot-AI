import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import {
  IconAlert,
  IconArrowRight,
  IconDownload,
  IconFileText,
  IconImage,
  IconLink as IconLinkIcon,
  IconPlus,
} from '@/components/ui/icons'
import { ApiError, downloadAuditPdf, getAudits } from '@/services/api'
import type { AuditSummary } from '@/types/audit'
import { formatDate, scoreTone } from '@/utils/formatters'

const scoreText = {
  good: 'text-low',
  fair: 'text-medium',
  poor: 'text-critical',
}

export function ReportsPage() {
  const { showToast } = useToast()
  const [audits, setAudits] = useState<AuditSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [exportingId, setExportingId] = useState<string>()
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getAudits()
      .then((list) => {
        if (active) setAudits(list)
      })
      .catch((caught) => {
        if (!active) return
        setError(caught instanceof ApiError ? caught.message : 'Reports could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const completed = audits.filter((audit) => audit.status === 'completed')

  async function handleExport(audit: AuditSummary) {
    if (exportingId) return
    setExportingId(audit.id)
    setActionError(undefined)
    try {
      await downloadAuditPdf(audit.id)
      showToast(`PDF export started for ${audit.name}.`)
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : 'The PDF report could not be downloaded.',
      )
    } finally {
      setExportingId(undefined)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Card>
        <CardHeader
          title="Completed reports"
          subtitle="Every analysis that finished processing, newest first"
          action={
            <Link
              to="/history"
              className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-500"
            >
              All analyses <IconArrowRight className="text-sm" />
            </Link>
          }
        />
        <div className="p-4">
          {actionError ? (
            <Alert
              tone="danger"
              title="PDF export failed"
              onDismiss={() => setActionError(undefined)}
              className="mb-3"
            >
              {actionError}
            </Alert>
          ) : null}

          {loading ? (
            <ReportRowsSkeleton />
          ) : error ? (
            <div className="px-2 py-8 text-center" role="alert">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-critical-soft text-critical">
                <IconAlert className="text-xl" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-ink">Could not load reports</h2>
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
            </div>
          ) : completed.length === 0 ? (
            <EmptyState
              icon={<IconFileText />}
              title="No completed reports yet"
              description="A report becomes available here after an analysis finishes processing. Start a new analysis to create one."
              action={
                <Link to="/new">
                  <Button icon={<IconPlus />}>New analysis</Button>
                </Link>
              }
            />
          ) : (
            <ul className="space-y-2.5">
              {completed.map((audit) => {
                const isExporting = exportingId === audit.id
                return (
                  <li
                    key={audit.id}
                    className="flex flex-col gap-3 rounded-control border border-line bg-surface/90 px-4 py-3.5 transition-colors duration-200 hover:border-brand-500/40 hover:bg-surface-raised sm:flex-row sm:items-center sm:gap-4"
                  >
                    <Link
                      to={`/audits/${audit.id}`}
                      className="focus-ring group flex min-w-0 flex-1 items-center gap-4 rounded-control"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-canvas text-ink-soft transition-colors group-hover:border-brand-500/30 group-hover:text-brand-600">
                        {audit.inputType === 'url' ? (
                          <IconLinkIcon className="text-base" />
                        ) : (
                          <IconImage className="text-base" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">
                          {audit.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-soft">
                          {formatDate(audit.createdAt)} · {audit.findingCount} findings
                          {audit.criticalCount > 0
                            ? ` · ${audit.criticalCount} critical`
                            : ''}
                        </span>
                      </span>
                    </Link>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="text-right">
                        <span
                          className={`tabular block text-base font-bold ${scoreText[scoreTone(audit.score)]}`}
                        >
                          {audit.score}
                        </span>
                        <span className="block text-[11px] uppercase tracking-wide text-ink-faint">
                          Score
                        </span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<IconDownload />}
                        loading={isExporting}
                        onClick={() => handleExport(audit)}
                        aria-label={`Export PDF for ${audit.name}`}
                      >
                        {isExporting ? 'Preparing…' : 'Export PDF'}
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </Card>

      <div className="flex items-start gap-2 rounded-control border border-dashed border-line px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <IconFileText aria-hidden="true" className="mt-0.5 shrink-0 text-base text-ink-faint" />
        <span>
          PDF exports render the stored report: scores, findings, limitations and audit metadata.
          Accessibility results appear only when the analysis used a public URL. Analyses still
          processing or failed are not listed here.
        </span>
      </div>
    </div>
  )
}

function ReportRowsSkeleton() {
  return (
    <div className="space-y-2.5">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex items-center gap-4 rounded-control border border-line bg-surface px-4 py-4"
        >
          <Skeleton className="h-9 w-9" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-1/5" />
          </div>
          <Skeleton className="h-8 w-24 rounded-control" />
        </div>
      ))}
    </div>
  )
}
