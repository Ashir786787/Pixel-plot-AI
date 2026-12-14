import { useId, type CSSProperties } from 'react'
import { Card } from '@/components/ui/Card'
import type { AuditReport } from '@/types/audit'
import { scoreTone } from '@/utils/formatters'

const tones = {
  good: {
    from: '#22C55E',
    to: '#4ADE80',
    label: 'Strong',
    chip: 'bg-low-soft text-low',
  },
  fair: {
    from: '#F59E0B',
    to: '#FBBF24',
    label: 'Needs work',
    chip: 'bg-medium-soft text-medium',
  },
  poor: {
    from: '#EF4444',
    to: '#F87171',
    label: 'Weak',
    chip: 'bg-critical-soft text-critical',
  },
}

export function ScoreCard({ report }: { report: AuditReport }) {
  const gradientId = `score-gradient-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const tone = tones[scoreTone(report.score)]
  const circumference = 2 * Math.PI * 44
  const offset = circumference - (report.score / 100) * circumference

  return (
    <Card className="relative overflow-hidden p-5">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-brand-500/10 to-transparent"
      />
      <div className="relative flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
          Heuristic audit score
        </p>
        <span className="rounded-full border border-line-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
          Estimate
        </span>
      </div>

      <div className="relative mt-4 flex items-center gap-5">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={tone.from} />
                <stop offset="100%" stopColor={tone.to} />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="44" fill="none" stroke="#293247" strokeWidth="10" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="animate-score-draw"
              style={
                {
                  '--score-circumference': String(circumference),
                  '--score-offset': String(offset),
                } as CSSProperties
              }
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular text-3xl font-bold text-ink">{report.score}</span>
            <span className="text-[11px] text-ink-faint">/ 100</span>
          </div>
        </div>

        <div className="space-y-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone.chip}`}>
            {tone.label}
          </span>
          <p className="text-sm leading-relaxed text-ink-soft">
            Weighted across {report.categoryScores.length} categories. An AI-assisted estimate, not
            an objective measure of user satisfaction.
          </p>
        </div>
      </div>

      <div className="relative mt-5 grid grid-cols-3 gap-3 border-t border-line-soft pt-4">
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
      <p className={`tabular text-lg font-semibold ${tone ?? 'text-ink'}`}>{value}</p>
      <p className="text-xs text-ink-soft">{label}</p>
    </div>
  )
}
