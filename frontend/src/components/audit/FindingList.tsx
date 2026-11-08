import { useMemo, useState } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconCheck } from '@/components/ui/icons'
import {
  priorityScore,
  SEVERITY_ORDER,
  type CodeSuggestion,
  type Finding,
  type Severity,
} from '@/types/audit'
import { cn } from '@/utils/cn'
import { FindingCard } from './FindingCard'

type Filter = 'All' | Severity

const filters: Filter[] = ['All', ...SEVERITY_ORDER]

interface FindingListProps {
  findings: Finding[]
  auditId: string
  codeSuggestions?: CodeSuggestion[]
  onSuggestion: (suggestion: CodeSuggestion) => void
  onReview: (finding: Finding) => void
}

export function FindingList({
  findings,
  auditId,
  codeSuggestions = [],
  onSuggestion,
  onReview,
}: FindingListProps) {
  const [filter, setFilter] = useState<Filter>('All')

  const suggestions = useMemo(
    () => new Map(codeSuggestions.map((suggestion) => [suggestion.findingId, suggestion])),
    [codeSuggestions],
  )

  const visible = useMemo(
    () =>
      findings
        .filter((finding) => filter === 'All' || finding.severity === filter)
        .sort((a, b) => priorityScore(b) - priorityScore(a)),
    [findings, filter],
  )

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
          Filter
        </span>
        {filters.map((option) => {
          const active = filter === option
          const count =
            option === 'All'
              ? findings.length
              : findings.filter((finding) => finding.severity === option).length
          return (
            <button
              key={option}
              onClick={() => setFilter(option)}
              className={cn(
                'focus-ring rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                active
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-surface text-ink-soft hover:border-brand-500 hover:text-ink',
              )}
            >
              {option} {count > 0 ? <span className="opacity-70">({count})</span> : null}
            </button>
          )
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<IconCheck />}
          title="No findings in this severity"
          description="Try another filter, or note that a clean screen does not guarantee no accessibility issues."
        />
      ) : (
        <div className="space-y-4">
          {visible.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              auditId={auditId}
              suggestion={suggestions.get(finding.id)}
              onSuggestion={onSuggestion}
              onReview={onReview}
            />
          ))}
        </div>
      )}
    </div>
  )
}
