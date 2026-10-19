import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { CategoryScore } from '@/types/audit'
import { categoryLabel, scoreTone } from '@/utils/formatters'

const toneBar = {
  good: 'bg-low',
  fair: 'bg-medium',
  poor: 'bg-critical',
}

export function CategoryBreakdown({ scores }: { scores: CategoryScore[] }) {
  const sorted = [...scores].sort((a, b) => a.score - b.score)

  return (
    <Card>
      <CardHeader
        title="Category breakdown"
        subtitle="Lower scores indicate more impactful issues"
      />
      <div className="space-y-4 p-5">
        {sorted.map((item) => (
          <div key={item.category}>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-ink">{categoryLabel(item.category)}</span>
              <span className="text-sm font-semibold text-ink-soft">{item.score}</span>
            </div>
            <ProgressBar
              value={item.score}
              barClassName={toneBar[scoreTone(item.score)]}
              className="h-1.5"
            />
          </div>
        ))}
      </div>
    </Card>
  )
}
