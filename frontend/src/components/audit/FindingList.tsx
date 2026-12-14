import { useMemo, useState } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import {
  IconCheck,
  IconClose,
  IconSearch,
} from '@/components/ui/icons'
import {
  priorityScore,
  SEVERITY_ORDER,
  type CodeSuggestion,
  type Finding,
  type Severity,
} from '@/types/audit'
import { cn } from '@/utils/cn'
import { categoryLabel } from '@/utils/formatters'
import { FindingCard } from './FindingCard'

type SeverityFilter = 'All' | Severity
type WorkFilter = 'all' | 'open' | 'closed'

const severityFilters: SeverityFilter[] = ['All', ...SEVERITY_ORDER]

const workFilters: { id: WorkFilter; label: string }[] = [
  { id: 'all', label: 'All work' },
  { id: 'open', label: 'Open work' },
  { id: 'closed', label: 'Done' },
]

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
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('All')
  const [workFilter, setWorkFilter] = useState<WorkFilter>('all')
  const [query, setQuery] = useState('')

  const suggestions = useMemo(
    () => new Map(codeSuggestions.map((suggestion) => [suggestion.findingId, suggestion])),
    [codeSuggestions],
  )

  const searched = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return findings.filter((finding) => {
      const status = finding.reviewStatus ?? 'open'
      const isOpen = status === 'open' || status === 'acknowledged'
      if (workFilter === 'open' && !isOpen) return false
      if (workFilter === 'closed' && isOpen) return false
      if (!needle) return true
      return [finding.title, finding.evidence, finding.recommendation, categoryLabel(finding.category)]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [findings, query, workFilter])

  const visible = useMemo(
    () =>
      searched
        .filter(
          (finding) =>
            severityFilter === 'All' || finding.severity === severityFilter,
        )
        .sort((a, b) => priorityScore(b) - priorityScore(a)),
    [searched, severityFilter],
  )

  const hasFilters = severityFilter !== 'All' || workFilter !== 'all' || query.trim() !== ''

  function clearFilters() {
    setSeverityFilter('All')
    setWorkFilter('all')
    setQuery('')
  }

  return (
    <div>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
            Filter
          </span>
          {severityFilters.map((option) => {
            const active = severityFilter === option
            const count =
              option === 'All'
                ? searched.length
                : searched.filter((finding) => finding.severity === option).length
            return (
              <button
                key={option}
                onClick={() => setSeverityFilter(option)}
                aria-pressed={active}
                className={cn(
                  'focus-ring inline-flex min-h-10 items-center rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-200 ease-standard',
                  active
                    ? 'border-brand-500 bg-brand text-white shadow-[0_8px_20px_-14px_rgba(124,58,237,0.9)]'
                    : 'border-line bg-surface text-ink-soft hover:border-brand-500/50 hover:bg-surface-raised hover:text-ink',
                )}
              >
                {option}{' '}
                {count > 0 ? (
                  <span className={cn('ml-0.5', active ? 'text-white/90' : 'text-ink-faint')}>
                    ({count})
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {workFilters.map((option) => (
            <button
              key={option.id}
              onClick={() => setWorkFilter(option.id)}
              aria-pressed={workFilter === option.id}
              className={cn(
                'focus-ring inline-flex min-h-10 items-center rounded-control border px-3.5 py-2 text-xs font-medium transition-all duration-200 ease-standard',
                workFilter === option.id
                  ? 'border-brand-500/60 bg-brand-50 text-brand-200 shadow-[inset_0_1px_0_rgba(196,181,253,0.08)]'
                  : 'border-line bg-surface text-ink-soft hover:border-brand-500/30 hover:bg-surface-raised hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Input
          aria-label="Search findings"
          placeholder="Search findings, evidence, or recommendations…"
          startIcon={<IconSearch />}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          wrapperClassName="min-w-[220px] flex-1"
        />
        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<IconClose />}
            onClick={clearFilters}
            className="mb-0.5"
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<IconCheck />}
          title={hasFilters ? 'No matching findings' : 'No findings in this severity'}
          description={
            hasFilters
              ? 'Try a different severity, work state, or search term. A clean screen does not guarantee no accessibility issues.'
              : 'Try another filter, or note that a clean screen does not guarantee no accessibility issues.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Show all findings
              </Button>
            ) : undefined
          }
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
