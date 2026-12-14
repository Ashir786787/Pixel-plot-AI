import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { IconAlert, IconShield } from '@/components/ui/icons'
import type { AccessibilityAudit, AccessibilityViolation } from '@/types/audit'
import { cn } from '@/utils/cn'

const impactStyles: Record<AccessibilityViolation['impact'], string> = {
  critical: 'bg-critical-soft text-critical',
  serious: 'bg-high-soft text-high',
  moderate: 'bg-medium-soft text-medium',
  minor: 'bg-low-soft text-low',
}

export function AccessibilityPanel({ audit }: { audit?: AccessibilityAudit | null }) {
  if (!audit) {
    return (
      <Card>
        <CardHeader
          title="Automated accessibility"
          subtitle="axe-core browser checks"
          action={<IconShield className="text-lg text-ink-faint" />}
        />
        <p className="px-5 py-4 text-sm leading-relaxed text-ink-soft">
          Browser-derived accessibility checks run automatically for public URL audits. Uploaded
          screenshots do not include DOM or computed styles, so no automated result is attached.
        </p>
      </Card>
    )
  }

  if (audit.status !== 'complete') {
    return (
      <Card>
        <CardHeader
          title="Automated accessibility"
          subtitle={audit.engine}
          action={<IconAlert className="text-lg text-medium" />}
        />
        <p className="px-5 py-4 text-sm leading-relaxed text-ink-soft">
          {audit.error ?? 'Automated accessibility checks were unavailable for this page.'}
        </p>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader
        title="Automated accessibility"
        subtitle={`${audit.engine} · supplementary evidence`}
        action={<IconShield className="text-lg text-brand-500" />}
      />
      <div className="space-y-4 p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric label="Automated score" value={`${audit.score ?? 0}`} />
          <Metric label="Rules failed" value={`${audit.violationCount}`} />
          <Metric label="Elements" value={`${audit.nodeCount}`} />
          <Metric
            label="Critical / serious"
            value={`${audit.criticalCount} / ${audit.seriousCount}`}
          />
        </div>

        {audit.violations.length === 0 ? (
          <p className="rounded-lg border border-low/30 bg-low-soft px-3 py-2 text-sm text-low">
            No automated WCAG A/AA violations were detected. This does not prove the page is
            accessible; manual keyboard and screen-reader testing is still required.
          </p>
        ) : (
          <ul className="space-y-3">
            {audit.violations.map((violation) => (
              <li
                key={violation.id}
                className="rounded-lg border border-line bg-surface px-3 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{violation.help || violation.id}</p>
                  <Badge className={cn(impactStyles[violation.impact])}>
                    {violation.impact}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{violation.description}</p>
                <p className="mt-2 text-[11px] text-ink-faint">
                  {violation.id} · {violation.nodeCount} element
                  {violation.nodeCount === 1 ? '' : 's'}
                  {violation.wcag.length > 0 ? ` · ${violation.wcag.join(', ')}` : ''}
                </p>
                {violation.nodes.length > 0 ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-brand-600">
                      Show affected elements
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {violation.nodes.map((node, index) => (
                        <li
                          key={`${violation.id}-${index}`}
                          className="rounded-md bg-canvas px-2 py-2 text-[11px] text-ink-soft"
                        >
                          <code className="break-all text-ink">{node.target || 'target hidden'}</code>
                          {node.summary ? <p className="mt-1">{node.summary}</p> : null}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11px] leading-relaxed text-ink-faint">
          Automated rules cover only a subset of WCAG. They cannot confirm reading order, keyboard
          traps, or whether alternative text is meaningful.
        </p>
      </div>
    </Card>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-canvas px-2 py-2 text-center">
      <p className="text-base font-bold leading-none text-ink">{value}</p>
      <p className="mt-1 text-[10px] uppercase tracking-wide text-ink-faint">{label}</p>
    </div>
  )
}
