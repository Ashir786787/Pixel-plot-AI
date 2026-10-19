import { Card } from '@/components/ui/Card'
import type { AuditReport } from '@/types/audit'
import { scoreTone } from '@/utils/formatters'

const tones = {
  good: { ring: '#059669', label: 'Strong', chip: 'bg-low-soft text-low' },
  fair: { ring: '#d97706', label: 'Needs work', chip: 'bg-medium-soft text-medium' },
  poor: { ring: '#dc2626', label: 'Weak', chip: 'bg-critical-soft text-critical' },
}

export function ScoreCard({ report }: { report: AuditReport }) {
  const tone = tones[scoreTone(report.score)]
  const circumference = 2 * Math.PI * 44
  const offset = circumference - (report.score / 100) * circumference

  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
        Heuristic audit score
      </p>

      <div className="mt-4 flex items-center gap-5">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#eef2f7" strokeWidth="10" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={tone.ring}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-ink">{report.score}</span>
            <span className="text-[11px] text-ink-faint">/ 100</span>
          </div>
        </div>

        <div className="space-y-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone.chip}`}>
            {tone.label}
          </span>
          <p className="text-sm text-ink-soft">
            Weighted across {report.categoryScores.length} categories. Not an objective measure of
            user satisfaction.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line-soft pt-4">
        <Stat label="Findings" value={report.findingCount} />
        <Stat label="Critical" value={report.criticalCount} tone="text-critical" />
        <Stat label="Categories" value={report.categoryScores.length} />
      </div>
    </Card>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div>
      <p className={`text-lg font-semibold ${tone ?? 'text-ink'}`}>{value}</p>
      <p className="text-xs text-ink-soft">{label}</p>
    </div>
  )
}
