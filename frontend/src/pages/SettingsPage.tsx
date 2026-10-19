import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { IconCode, IconShield, IconSparkles } from '@/components/ui/icons'

const providerRows = [
  { label: 'Vision provider', value: 'Groq vision API (candidate)' },
  { label: 'Fallback', value: 'Google Gemini' },
  { label: 'Output validation', value: 'Pydantic structured schema' },
  { label: 'Prompt version', value: 'audit-prompt-v1' },
]

const stack = [
  'React 19 + Vite + TypeScript',
  'Tailwind CSS design tokens',
  'FastAPI + Pydantic backend',
  'SQLite persistence (MVP)',
  'Playwright capture (Phase 2)',
]

export function SettingsPage() {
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
                <span className="text-sm font-medium text-ink">{row.value}</span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 px-5 py-3">
              <span className="text-sm text-ink-soft">Status</span>
              <Badge className="bg-low-soft text-low" dot="bg-low">
                Connected
              </Badge>
            </div>
          </div>
          <div className="border-t border-line-soft p-5">
            <Button variant="secondary" size="sm" icon={<IconCode />}>
              Test provider connection
            </Button>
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
