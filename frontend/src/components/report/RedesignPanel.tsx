import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { IconLayers, IconSparkles } from '@/components/ui/icons'
import type { RedesignSpec } from '@/types/audit'

interface RedesignPanelProps {
  redesign?: RedesignSpec | null
  onGenerate: () => void
  generating?: boolean
}

export function RedesignPanel({ redesign, onGenerate, generating = false }: RedesignPanelProps) {
  if (!redesign) {
    return (
      <Card>
        <CardHeader
          title="Redesign specification"
          subtitle="A prioritised, implementation-ready direction"
          action={<IconLayers className="text-lg text-ink-faint" />}
        />
        <div className="space-y-3 p-5">
          <p className="text-sm leading-relaxed text-ink-soft">
            Generate a redesign direction grounded in the findings above: design tokens, per-area
            changes, reusable component guidance, and ordered implementation steps.
          </p>
          <Button
            variant="secondary"
            size="sm"
            icon={<IconSparkles />}
            onClick={onGenerate}
            disabled={generating}
          >
            {generating ? 'Generating redesign…' : 'Generate redesign specification'}
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader
        title="Redesign specification"
        subtitle={`${redesign.provider} · ${redesign.model}`}
        action={<IconLayers className="text-lg text-brand-500" />}
      />
      <div className="space-y-5 p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Concept</p>
          <p className="mt-1 text-sm leading-relaxed text-ink">{redesign.concept}</p>
          {redesign.rationale ? (
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{redesign.rationale}</p>
          ) : null}
        </div>

        {redesign.tokens.length > 0 ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Design tokens
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-wide text-ink-faint">
                    <th className="py-2 pr-3 font-semibold">Token</th>
                    <th className="py-2 pr-3 font-semibold">Value</th>
                    <th className="py-2 font-semibold">Usage</th>
                  </tr>
                </thead>
                <tbody>
                  {redesign.tokens.map((token) => (
                    <tr key={token.name} className="border-b border-line-soft align-top">
                      <td className="py-2 pr-3 font-mono text-xs text-brand-600">{token.name}</td>
                      <td className="py-2 pr-3 font-mono text-xs text-ink">{token.value}</td>
                      <td className="py-2 text-xs text-ink-soft">{token.usage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {redesign.changes.length > 0 ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Per-area changes
            </p>
            <ul className="mt-2 space-y-3">
              {redesign.changes.map((change, index) => (
                <li
                  key={`${change.area}-${index}`}
                  className="rounded-lg border border-line bg-surface p-3"
                >
                  <p className="text-sm font-semibold text-ink">{change.area}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                    <span className="font-semibold text-ink">Issue.</span> {change.issue}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-ink">
                    <span className="font-semibold">Change.</span> {change.change}
                  </p>
                  {change.css ? (
                    <pre className="mt-2 overflow-x-auto rounded-control border border-line bg-panel px-3 py-2 text-[11px] leading-relaxed text-brand-100">
                      <code>{change.css}</code>
                    </pre>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {redesign.componentNotes.length > 0 ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Component guidance
            </p>
            <ul className="mt-2 space-y-2">
              {redesign.componentNotes.map((note) => (
                <li key={note} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                  {note}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {redesign.steps.length > 0 ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Implementation steps
            </p>
            <ol className="mt-2 space-y-2">
              {redesign.steps.map((step, index) => (
                <li key={`${index}-${step}`} className="flex gap-2.5 text-sm leading-relaxed text-ink">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-200">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-4">
          <p className="text-[11px] text-ink-faint">
            Generated {new Date(redesign.generatedAt).toLocaleString()}. Review before implementing;
            suggestions are not guaranteed to resolve every finding.
          </p>
          <Button variant="secondary" size="sm" onClick={onGenerate} disabled={generating}>
            {generating ? 'Regenerating…' : 'Regenerate'}
          </Button>
        </div>
      </div>
    </Card>
  )
}
