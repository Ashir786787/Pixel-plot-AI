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
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { MockScreenshot } from '@/components/ui/MockScreenshot'
import { useToast } from '@/components/ui/toast-context'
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
  const { showToast } = useToast()
  const [report, setReport] = useState<AuditReport | null>(null)
  const [loadError, setLoadError] = useState<{ auditId: string; message: string } | null>(null)
  const [actionError, setActionError] = useState<string>()
  const [deleting, setDeleting] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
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

  function handleDelete() {
    if (!report || deleting) return
    setConfirmingDelete(true)
  }

  async function confirmDelete() {
    if (!report || deleting) return

    setDeleting(true)
    setActionError(undefined)
    try {
      await deleteAudit(report.id)
      showToast('Analysis deleted.')
      navigate('/history')
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : 'The analysis could not be deleted.',
      )
      setDeleting(false)
      setConfirmingDelete(false)
    }
  }

  async function handleGenerateRedesign() {
    if (!report || generatingRedesign) return
    setGeneratingRedesign(true)
    setActionError(undefined)
    try {
      const redesign = await generateRedesign(report.id)
      setReport((current) => (current && current.id === report.id ? { ...current, redesign } : current))
      showToast('Redesign specification is ready.')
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
      showToast('PDF report is downloading.')
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : 'The PDF report could not be downloaded.',
      )
    } finally {
      setExportingPdf(false)
    }
  }

  function handleCompare() {
    if (report) navigate(`/compare?target=${encodeURIComponent(report.id)}`)
  }

  async function handleCopyLink() {
    if (!navigator.clipboard) {
      showToast('Clipboard access is unavailable in this browser.', 'error')
      return
    }
    try {
      await navigator.clipboard.writeText(window.location.href)
      showToast('Report link copied.')
    } catch {
      showToast('The report link could not be copied.', 'error')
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
              <Button variant="secondary">Back to analysis history</Button>
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  if (!report || report.id !== auditId) {
    return (
      <div className="flex items-center justify-center py-24 text-ink-soft">
        <Spinner className="h-6 w-6 text-brand-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/history"
          className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-surface hover:text-brand-600"
        >
          <IconArrowRight className="rotate-180 text-sm" />
          Back to analysis history
        </Link>
        <ExportActions
          onDelete={handleDelete}
          deleting={deleting}
          onGenerateRedesign={handleGenerateRedesign}
          onExportPdf={handleExportPdf}
          onCompare={handleCompare}
          onCopyLink={() => void handleCopyLink()}
          generatingRedesign={generatingRedesign}
          exportingPdf={exportingPdf}
          hasRedesign={Boolean(report.redesign)}
        />
      </div>

      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <ReportHeader report={report} />
          <div>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Prioritized findings</h3>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Ranked by impact × confidence × reach
                </p>
              </div>
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                {report.findingCount} total
              </span>
            </div>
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

        <div className="min-w-0 space-y-6">
          <ScoreCard report={report} />
          <Card className="overflow-hidden p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
                Captured input
              </p>
              <span className="rounded-full bg-line-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
                {report.viewport}
              </span>
            </div>
            {report.imageUrl ? (
              <img
                src={resolveAssetUrl(report.imageUrl)}
                alt={`Captured interface: ${report.sourceLabel}`}
                className="max-h-72 w-full rounded-lg border border-line bg-white object-contain"
              />
            ) : (
              <MockScreenshot highlight />
            )}
            <p className="mt-2.5 truncate text-[11px] text-ink-soft" title={report.sourceLabel}>
              {report.sourceLabel}
            </p>
          </Card>
          <AccessibilityPanel audit={report.accessibility} />
          <CategoryBreakdown scores={report.categoryScores} />
          <LimitationsPanel />
        </div>
      </div>

      <Dialog
        open={confirmingDelete}
        onClose={() => {
          if (!deleting) setConfirmingDelete(false)
        }}
        title="Delete this analysis?"
        description="This removes the analysis, its findings and the stored screenshot. This cannot be undone."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmingDelete(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => void confirmDelete()}
              loading={deleting}
            >
              {deleting ? 'Deleting…' : 'Delete analysis'}
            </Button>
          </>
        }
      />
    </div>
  )
}
