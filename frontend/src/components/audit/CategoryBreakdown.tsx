import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { CategoryScore } from '@/types/audit'
import { categoryLabel, scoreTone } from '@/utils/formatters'

const toneBar = {
  good: 'bg-low',
  fair: 'bg-medium',
  poor: 'bg-critical',
}

const toneText = {
  good: 'text-low',
  fair: 'text-medium',
  poor: 'text-critical',
}

export function CategoryBreakdown({ scores }: { scores: CategoryScore[] }) {
  const sorted = [...scores].sort((a, b) => a.score - b.score)

  return (
    <Card>
      <CardHeader
        title="Category breakdown"
        subtitle="Lower scores indicate more impactful issues"
        action={<span className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">0–100</span>}
      />
      <div className="space-y-4 p-5">
        {sorted.map((item) => {
          const tone = scoreTone(item.score)
          return (
            <div key={item.category}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink">{categoryLabel(item.category)}</span>
                <span className={`tabular text-sm font-semibold ${toneText[tone]}`}>
                  {item.score}
                </span>
              </div>
              <ProgressBar
                value={item.score}
                label={`${categoryLabel(item.category)} score: ${item.score} out of 100`}
                barClassName={toneBar[tone]}
                className="h-1.5"
              />
            </div>
          )
        })}
      </div>
    </Card>
  )
}
