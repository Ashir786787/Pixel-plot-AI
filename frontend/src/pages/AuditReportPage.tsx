import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CategoryBreakdown } from '@/components/audit/CategoryBreakdown'
import { FindingList } from '@/components/audit/FindingList'
import { ScoreCard } from '@/components/audit/ScoreCard'
import { ExportActions } from '@/components/report/ExportActions'
import { AccessibilityPanel } from '@/components/report/AccessibilityPanel'
import { LimitationsPanel } from '@/components/report/LimitationsPanel'
import { RedesignPanel } from '@/components/report/RedesignPanel'
import { ReportHeader } from '@/components/report/ReportHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MockScreenshot } from '@/components/ui/MockScreenshot'
import { Spinner } from '@/components/ui/Spinner'
import { IconAlert, IconArrowRight } from '@/components/ui/icons'
import {
  ApiError,
  deleteAudit,
  downloadAuditPdf,
  generateRedesign,
  getAudit,
  resolveAssetUrl,
} from '@/services/api'
import type { AuditReport, CodeSuggestion, Finding } from '@/types/audit'

export function AuditReportPage() {
  const { auditId = '' } = useParams()
  const navigate = useNavigate()
  const [report, setReport] = useState<AuditReport | null>(null)
  const [loadError, setLoadError] = useState<{ auditId: string; message: string } | null>(null)
  const [actionError, setActionError] = useState<string>()
  const [deleting, setDeleting] = useState(false)
  const [generatingRedesign, setGeneratingRedesign] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getAudit(auditId)
      .then((value) => {
        if (active) setReport(value)
      })
      .catch((caught) => {
        if (!active) return
        setLoadError({
          auditId,
          message:
            caught instanceof ApiError
              ? caught.status === 404
                ? 'This audit no longer exists. It may have been deleted.'
                : caught.message
              : 'The audit report could not be loaded.',
        })
      })
    return () => {
      active = false
    }
  }, [auditId, reloadKey])

  // Tie the error to the audit it belongs to so navigating to another report
  // does not display a stale failure.
  const errorMessage = loadError?.auditId === auditId ? loadError.message : undefined

  async function handleDelete() {
    if (!report || deleting) return
    if (!window.confirm('Delete this audit and its screenshot? This cannot be undone.')) return

    setDeleting(true)
    setActionError(undefined)
    try {
      await deleteAudit(report.id)
      navigate('/history')
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : 'The audit could not be deleted.',
      )
      setDeleting(false)
    }
  }

  async function handleGenerateRedesign() {
    if (!report || generatingRedesign) return
    setGeneratingRedesign(true)
    setActionError(undefined)
    try {
      const redesign = await generateRedesign(report.id)
      setReport((current) => (current && current.id === report.id ? { ...current, redesign } : current))
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : 'The redesign specification could not be generated.',
      )
    } finally {
      setGeneratingRedesign(false)
    }
  }

  async function handleExportPdf() {
    if (!report || exportingPdf) return
    setExportingPdf(true)
    setActionError(undefined)
    try {
      await downloadAuditPdf(report.id)
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : 'The PDF report could not be downloaded.',
      )
    } finally {
      setExportingPdf(false)
    }
  }

  function handleSuggestion(suggestion: CodeSuggestion) {
    setReport((current) => {
      if (!current) return current
      const others = (current.codeSuggestions ?? []).filter(
        (item) => item.findingId !== suggestion.findingId,
      )
      return { ...current, codeSuggestions: [...others, suggestion] }
    })
  }

  function handleReview(updated: Finding) {
    setReport((current) => {
      if (!current) return current
      return {
        ...current,
        findings: current.findings.map((finding) =>
          finding.id === updated.id ? updated : finding,
        ),
      }
    })
  }

  if (errorMessage) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <Card className="p-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-critical-soft text-critical">
            <IconAlert className="text-xl" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">Report unavailable</h2>
          <p className="mt-2 text-sm text-ink-soft">{errorMessage}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => {
                setLoadError(null)
                setReport(null)
                setReloadKey((value) => value + 1)
              }}
            >
              Try again
            </Button>
            <Link to="/history">
              <Button variant="secondary">Back to history</Button>
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  if (!report || report.id !== auditId) {
    return (
      <div className="flex items-center justify-center py-24 text-ink-soft">
        <Spinner className="h-6 w-6 text-brand" />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Link
        to="/history"
        className="focus-ring inline-flex items-center gap-1 rounded-md text-xs font-medium text-ink-soft hover:text-brand"
      >
        <IconArrowRight className="rotate-180 text-sm" />
        Back to history
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">Audit report</h2>
          <p className="text-sm text-ink-soft">
            {report.findingCount} findings ranked by transparent priority score
          </p>
        </div>
        <ExportActions
          onDelete={handleDelete}
          deleting={deleting}
          onGenerateRedesign={handleGenerateRedesign}
          onExportPdf={handleExportPdf}
          generatingRedesign={generatingRedesign}
          exportingPdf={exportingPdf}
          hasRedesign={Boolean(report.redesign)}
        />
      </div>

      {actionError ? (
        <div className="flex items-start gap-2 rounded-lg border border-critical/30 bg-critical-soft px-3 py-2.5 text-sm text-critical">
          <IconAlert className="mt-0.5 shrink-0" />
          {actionError}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <ReportHeader report={report} />
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink">Prioritized findings</h3>
            <FindingList
              findings={report.findings}
              auditId={report.id}
              codeSuggestions={report.codeSuggestions}
              onSuggestion={handleSuggestion}
              onReview={handleReview}
            />
          </div>
          <RedesignPanel
            redesign={report.redesign}
            onGenerate={handleGenerateRedesign}
            generating={generatingRedesign}
          />
        </div>

        <div className="space-y-6">
          <ScoreCard report={report} />
          <Card className="p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Captured input
            </p>
            {report.imageUrl ? (
              <img
                src={resolveAssetUrl(report.imageUrl)}
                alt={`Captured interface: ${report.sourceLabel}`}
                className="max-h-72 w-full rounded-lg border border-line bg-white object-contain"
              />
            ) : (
              <MockScreenshot highlight />
            )}
          </Card>
          <AccessibilityPanel audit={report.accessibility} />
          <CategoryBreakdown scores={report.categoryScores} />
          <LimitationsPanel />
        </div>
      </div>
    </div>
  )
}
