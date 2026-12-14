import { useEffect, useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/toast-context'
import {
  IconAlert,
  IconCheck,
  IconChevron,
  IconCode,
  IconEye,
  IconNote,
  IconShield,
  IconSparkles,
} from '@/components/ui/icons'
import { ApiError, generateCodeSuggestion, updateFindingReview } from '@/services/api'
import { categoryLabel, formatRelativeTime, severityStyles } from '@/utils/formatters'
import {
  priorityScore,
  type CodeSuggestion,
  type Finding,
  type ReviewStatus,
} from '@/types/audit'
import { cn } from '@/utils/cn'

const reviewStyles: Record<
  ReviewStatus,
  { label: string; badge: string; dot: string }
> = {
  open: { label: 'Open', badge: 'bg-canvas text-ink-soft', dot: 'bg-ink-faint' },
  acknowledged: {
    label: 'Acknowledged',
    badge: 'bg-brand-50 text-brand-600',
    dot: 'bg-brand',
  },
  resolved: { label: 'Resolved', badge: 'bg-low-soft text-low', dot: 'bg-low' },
  ignored: { label: 'Ignored', badge: 'bg-line-soft text-ink-soft', dot: 'bg-ink-faint' },
}

const reviewOptions: ReviewStatus[] = ['open', 'acknowledged', 'resolved', 'ignored']

interface FindingCardProps {
  finding: Finding
  auditId: string
  suggestion?: CodeSuggestion
  onSuggestion: (suggestion: CodeSuggestion) => void
  onReview: (finding: Finding) => void
}

export function FindingCard({
  finding,
  auditId,
  suggestion,
  onSuggestion,
  onReview,
}: FindingCardProps) {
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [note, setNote] = useState(finding.reviewNote ?? '')
  const [error, setError] = useState<string>()
  const [reviewError, setReviewError] = useState<string>()
  const style = severityStyles[finding.severity]
  const priority = priorityScore(finding)
  const reviewStatus = finding.reviewStatus ?? 'open'
  const review = reviewStyles[reviewStatus]

  async function handleReview(nextStatus: ReviewStatus) {
    if (reviewing || nextStatus === reviewStatus) return
    setReviewing(true)
    setReviewError(undefined)
    try {
      const updated = await updateFindingReview(finding.id, nextStatus)
      onReview(updated)
      showToast(`Finding marked ${reviewStyles[nextStatus].label.toLowerCase()}.`)
    } catch (caught) {
      setReviewError(
        caught instanceof ApiError
          ? caught.message
          : 'The review status could not be updated. Try again.',
      )
    } finally {
      setReviewing(false)
    }
  }

  async function handleSaveNote(clear = false) {
    if (savingNote || reviewing) return
    setSavingNote(true)
    setReviewError(undefined)
    try {
      const updated = await updateFindingReview(
        finding.id,
        reviewStatus,
        clear ? '' : note.trim(),
      )
      onReview(updated)
      setNote(updated.reviewNote ?? '')
      showToast(clear ? 'Review note cleared.' : 'Review note saved.')
    } catch (caught) {
      setReviewError(
        caught instanceof ApiError
          ? caught.message
          : 'The review note could not be saved. Try again.',
      )
    } finally {
      setSavingNote(false)
    }
  }

  async function handleGenerate() {
    if (generating) return
    setGenerating(true)
    setError(undefined)
    try {
      const value = await generateCodeSuggestion(auditId, finding.id)
      onSuggestion(value)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'The implementation suggestion could not be generated.',
      )
    } finally {
      setGenerating(false)
    }
  }

  return (
    <article className="card group relative overflow-hidden transition-colors duration-200 hover:border-line">
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1', style.bar)} />
      <div className="flex flex-col gap-3 p-5 pl-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={style.badge} dot={style.dot}>
              {finding.severity}
            </Badge>
            <Badge className={review.badge} dot={review.dot}>
              {review.label}
            </Badge>
            <span className="text-xs font-medium text-ink-soft">
              {categoryLabel(finding.category)}
            </span>
          </div>
          <h3 className="mt-2 text-base font-semibold leading-snug text-ink">
            {finding.title}
          </h3>
        </div>
        <div className="flex items-center gap-3 sm:flex-col sm:items-end">
          <div className="rounded-control border border-line bg-canvas px-2.5 py-1.5 text-right">
            <p className="tabular text-lg font-bold leading-none text-ink">{priority}</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-wide text-ink-faint">priority</p>
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-line-soft py-4 pl-6 pr-5">
        <Section icon={<IconEye />} label="Evidence">
          {finding.evidence}
        </Section>
        <Section icon={<IconCheck />} label="Recommendation">
          {finding.recommendation}
        </Section>
      </div>

      {open ? (
        <div className="space-y-3 border-t border-line-soft bg-canvas py-4 pl-6 pr-5">
          <div className="grid grid-cols-3 gap-3">
            <Metric label="Impact" value={finding.impact} />
            <Metric label="Confidence" value={finding.confidence} />
            <Metric label="Reach" value={finding.reach} />
          </div>

          <div className="rounded-lg border border-line bg-surface p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
              <span className="text-brand-500">
                <IconCheck />
              </span>
              Review status
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {reviewOptions.map((option) => (
                <Button
                  key={option}
                  size="sm"
                  variant={reviewStatus === option ? 'primary' : 'secondary'}
                  disabled={reviewing}
                  onClick={() => handleReview(option)}
                >
                  {reviewStyles[option].label}
                </Button>
              ))}
            </div>
            <div className="mt-3 border-t border-line-soft pt-3">
              <label
                htmlFor={`review-note-${finding.id}`}
                className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft"
              >
                <IconNote className="text-brand-500" />
                Review note
              </label>
              <textarea
                id={`review-note-${finding.id}`}
                value={note}
                maxLength={1000}
                rows={2}
                disabled={reviewing || savingNote}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Add context, an owner, or the fix you plan to make..."
                className="focus-ring mt-1.5 w-full resize-y rounded-control border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={
                    savingNote ||
                    reviewing ||
                    note.trim() === (finding.reviewNote ?? '')
                  }
                  onClick={() => void handleSaveNote()}
                >
                  {savingNote ? 'Saving…' : 'Save note'}
                </Button>
                {finding.reviewNote ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={savingNote || reviewing}
                    onClick={() => void handleSaveNote(true)}
                  >
                    Clear note
                  </Button>
                ) : null}
                {finding.reviewedAt ? (
                  <span className="text-[11px] text-ink-faint">
                    Reviewed {formatRelativeTime(finding.reviewedAt)}
                  </span>
                ) : null}
              </div>
            </div>
            {reviewError ? (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-critical">
                <IconAlert className="mt-0.5 shrink-0 text-sm" />
                {reviewError}
              </p>
            ) : null}
          </div>

          {finding.implementation ? (
            <Section icon={<IconCode />} label="Quick implementation hint">
              <code className="mt-1 block overflow-x-auto rounded-control border border-line bg-panel px-3 py-2 text-xs text-brand-100">
                {finding.implementation}
              </code>
            </Section>
          ) : null}

          <div className="rounded-lg border border-line bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                <span className="text-brand-500">
                  <IconCode />
                </span>
                Code suggestion
              </p>
              <Button
                variant="secondary"
                size="sm"
                icon={<IconSparkles />}
                onClick={handleGenerate}
                disabled={generating}
              >
                {generating
                  ? 'Generating…'
                  : suggestion
                    ? 'Regenerate code'
                    : 'Generate code'}
              </Button>
            </div>

            {error ? (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-critical">
                <IconAlert className="mt-0.5 shrink-0 text-sm" />
                {error}
              </p>
            ) : null}

            {suggestion ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm leading-relaxed text-ink">{suggestion.summary}</p>
                {suggestion.css ? (
                  <CodeBlock label="CSS" code={suggestion.css} />
                ) : null}
                {suggestion.react ? (
                  <CodeBlock label="React + TypeScript" code={suggestion.react} />
                ) : null}
                {suggestion.notes.length > 0 ? (
                  <ul className="space-y-1.5">
                    {suggestion.notes.map((note) => (
                      <li key={note} className="flex gap-2 text-xs leading-relaxed text-ink-soft">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-500" />
                        {note}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="text-[11px] text-ink-faint">
                  {suggestion.provider} · {suggestion.model}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                Generate a focused CSS and React example for this finding. Review and adapt the code
                before integrating it.
              </p>
            )}
          </div>

          {finding.limitations ? (
            <Section icon={<IconShield />} label="Limitations">
              {finding.limitations}
            </Section>
          ) : null}
        </div>
      ) : null}

      <button
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="focus-ring flex min-h-11 w-full items-center justify-center gap-1.5 border-t border-line-soft py-3 text-xs font-semibold text-brand-600 transition-colors duration-200 hover:bg-brand-50/80 hover:text-brand-500"
      >
        <IconSparkles className="text-sm" />
        {open ? 'Hide detail' : 'Why this matters'}
        <IconChevron className={cn('text-sm transition-transform', open && 'rotate-180')} />
      </button>
    </article>
  )
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copyCode() {
    try {
      await navigator.clipboard?.writeText(code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">{label}</p>
        <button
          type="button"
          onClick={() => void copyCode()}
          className="focus-ring inline-flex min-h-7 items-center rounded-md border border-line bg-canvas px-2 text-[11px] font-medium text-brand-600 transition-colors hover:border-brand-500/40 hover:text-brand-500"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-control border border-line bg-panel px-3 py-2 text-[11px] leading-relaxed text-brand-100">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function Section({
  icon,
  label,
  children,
}: {
  icon: ReactNode
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
        <span className="text-brand-500">{icon}</span>
        {label}
      </p>
      <div className="mt-1 text-sm leading-relaxed text-ink">{children}</div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2">
      <p className="text-sm font-semibold text-ink">
        {value}
        <span className="text-xs font-normal text-ink-faint">/5</span>
      </p>
      <p className="text-[11px] text-ink-soft">{label}</p>
    </div>
  )
}
