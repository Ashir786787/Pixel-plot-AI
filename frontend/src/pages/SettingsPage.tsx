import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { IconAlert, IconCode, IconShield, IconSparkles } from '@/components/ui/icons'
import { ApiError, getHealth, type HealthStatus } from '@/services/api'

const stack = [
  'React 19 + Vite + TypeScript',
  'Tailwind CSS design tokens',
  'FastAPI + Pydantic backend',
  'SQLite persistence (MVP)',
  'Playwright guarded URL capture',
  'axe-core accessibility checks',
  'Groq / Gemini vision adapters',
]

export function SettingsPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getHealth()
      .then((value) => {
        if (active) setHealth(value)
      })
      .catch((caught) => {
        if (!active) return
        setError(
          caught instanceof ApiError ? caught.message : 'Provider status could not be checked.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const providerLabel = health
    ? health.visionProvider === 'mock'
      ? 'Mock vision (offline)'
      : health.visionProvider === 'groq'
        ? 'Groq vision API'
        : health.visionProvider
    : '—'

  const providerRows = [
    { label: 'Vision provider', value: loading ? 'Checking…' : providerLabel },
    { label: 'Model', value: health?.visionModel ?? '—' },
    { label: 'Alternate provider', value: 'Google Gemini adapter available' },
    { label: 'Output validation', value: 'Pydantic structured schema' },
    { label: 'Prompt versions', value: 'audit · redesign · code (v1)' },
    {
      label: 'URL capture',
      value: health
        ? health.urlCaptureEnabled
          ? health.urlCaptureReady
            ? 'Enabled (Playwright)'
            : 'Dependency missing'
          : 'Disabled'
        : '—',
    },
    {
      label: 'Accessibility checks',
      value: health
        ? health.accessibilityEnabled
          ? health.accessibilityReady
            ? 'Enabled (axe-core)'
            : 'Engine missing'
          : 'Disabled'
        : '—',
    },
    {
      label: 'PDF export',
      value: health ? (health.pdfReady ? 'Enabled (ReportLab)' : 'Dependency missing') : '—',
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Model provider"
            subtitle="Calls are made only from the backend"
            action={<IconSparkles className="text-lg text-brand" />}
          />
          <div className="divide-y divide-line-soft">
            {providerRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="text-sm text-ink-soft">{row.label}</span>
                <span className="max-w-[60%] truncate text-right text-sm font-medium text-ink">
                  {row.value}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 px-5 py-3">
              <span className="text-sm text-ink-soft">Status</span>
              {error ? (
                <Badge className="bg-critical-soft text-critical" dot="bg-critical">
                  Unavailable
                </Badge>
              ) : health?.visionReady ? (
                <Badge className="bg-low-soft text-low" dot="bg-low">
                  Connected
                </Badge>
              ) : (
                <Badge className="bg-medium-soft text-medium" dot="bg-medium">
                  API key needed
                </Badge>
              )}
            </div>
          </div>
          <div className="border-t border-line-soft p-5">
            <Button
              variant="secondary"
              size="sm"
              icon={<IconCode />}
              onClick={() => {
                setLoading(true)
                setError(undefined)
                setReloadKey((value) => value + 1)
              }}
              disabled={loading}
            >
              {loading ? 'Checking connection…' : 'Test provider connection'}
            </Button>
            {error ? (
              <p className="mt-3 flex items-start gap-1.5 text-xs text-critical">
                <IconAlert className="mt-0.5 shrink-0 text-sm" />
                {error}
              </p>
            ) : null}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Privacy & responsible use"
            subtitle="How inputs and outputs are handled"
            action={<IconShield className="text-lg text-ink-faint" />}
          />
          <ul className="space-y-3 p-5 text-sm text-ink-soft">
            <li>API keys are stored only in backend environment variables, never in the browser.</li>
            <li>Uploaded screenshots are stored outside public static folders.</li>
            <li>Generated code is shown for review and never executed automatically.</li>
            <li>Findings are advisory and require human confirmation before acting.</li>
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Project information" subtitle="PixelPilot AI - Generative AI subject project" />
        <div className="grid gap-6 p-5 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Technology stack
            </p>
            <ul className="mt-3 space-y-2">
              {stack.map((item) => (
                <li key={item} className="flex items-center gap-2 text-sm text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-canvas p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Model disclaimer
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              PixelPilot provides AI-assisted design feedback. It does not replace professional
              usability research, guarantee conversion improvements, or verify functionality from a
              screenshot alone.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
