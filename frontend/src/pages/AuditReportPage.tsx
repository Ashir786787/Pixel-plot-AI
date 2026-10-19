import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CategoryBreakdown } from '@/components/audit/CategoryBreakdown'
import { FindingList } from '@/components/audit/FindingList'
import { ScoreCard } from '@/components/audit/ScoreCard'
import { ExportActions } from '@/components/report/ExportActions'
import { LimitationsPanel } from '@/components/report/LimitationsPanel'
import { ReportHeader } from '@/components/report/ReportHeader'
import { Card } from '@/components/ui/Card'
import { MockScreenshot } from '@/components/ui/MockScreenshot'
import { Spinner } from '@/components/ui/Spinner'
import { IconArrowRight } from '@/components/ui/icons'
import { getAudit } from '@/services/api'
import type { AuditReport } from '@/types/audit'

export function AuditReportPage() {
  const { auditId = 'aud-1042' } = useParams()
  const [result, setResult] = useState<{ id: string; report: AuditReport } | null>(null)

  useEffect(() => {
    let active = true
    getAudit(auditId).then((report) => {
      if (active) setResult({ id: auditId, report })
    })
    return () => {
      active = false
    }
  }, [auditId])

  if (!result || result.id !== auditId) {
    return (
      <div className="flex items-center justify-center py-24 text-ink-soft">
        <Spinner className="h-6 w-6 text-brand" />
      </div>
    )
  }

  const report = result.report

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
        <ExportActions />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <ReportHeader report={report} />
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink">Prioritized findings</h3>
            <FindingList findings={report.findings} />
          </div>
        </div>

        <div className="space-y-6">
          <ScoreCard report={report} />
          <Card className="p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Captured input
            </p>
            <MockScreenshot highlight />
          </Card>
          <CategoryBreakdown scores={report.categoryScores} />
          <LimitationsPanel />
        </div>
      </div>
    </div>
  )
}
