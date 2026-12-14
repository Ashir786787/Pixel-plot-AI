import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dropzone } from '@/components/upload/Dropzone'
import { ImagePreview } from '@/components/upload/ImagePreview'
import { UrlForm } from '@/components/upload/UrlForm'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/toast-context'
import {
  IconAlert,
  IconCheck,
  IconImage,
  IconLink,
  IconShield,
  IconSparkles,
  IconUpload,
} from '@/components/ui/icons'
import { ApiError, captureAudit, uploadAudit } from '@/services/api'
import { cn } from '@/utils/cn'

type Mode = 'screenshot' | 'url'

const viewports = [
  {
    id: 'desktop',
    label: 'Desktop',
    size: '1440 × 900',
    hint: 'Recommended',
    frame: 'h-4 w-6 rounded-[2px]',
  },
  { id: 'tablet', label: 'Tablet', size: '834 × 1112', frame: 'h-5 w-4 rounded-[2px]' },
  { id: 'mobile', label: 'Mobile', size: '390 × 844', frame: 'h-5 w-2.5 rounded-[2px]' },
]

const screenshotSteps = [
  'Validating image',
  'Uploading screenshot',
  'Analyzing with vision model',
  'Validating structured output',
  'Scoring and prioritizing findings',
]

const urlSteps = [
  'Validating public URL',
  'Rendering page in a headless browser',
  'Capturing the interface',
  'Analyzing with vision model',
  'Validating and scoring findings',
]

export function NewAuditPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const timerRef = useRef<number | null>(null)
  const [mode, setMode] = useState<Mode>('screenshot')
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string>()
  const [viewport, setViewport] = useState('desktop')
  const [analyzing, setAnalyzing] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string>()
  const [pendingUrl, setPendingUrl] = useState('')

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
    },
    [],
  )

  function currentViewport() {
    return viewports.find((option) => option.id === viewport) ?? viewports[0]
  }

  async function runAudit(action: () => Promise<{ id: string }>, labels: string[]) {
    if (analyzing) return

    setError(undefined)
    setAnalyzing(true)
    setStep(0)
    timerRef.current = window.setInterval(() => {
      setStep((current) => Math.min(current + 1, labels.length - 1))
    }, 1800)

    try {
      const report = await action()
      setStep(labels.length)
      showToast('Analysis complete. Opening your report.')
      navigate(`/audits/${report.id}`)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'The audit could not be completed. Please try again.',
      )
      setAnalyzing(false)
      setStep(0)
    } finally {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }

  function startAnalysis() {
    if (mode !== 'screenshot' || !file || analyzing) return
    const selected = currentViewport()
    void runAudit(() => uploadAudit(file, selected.size), screenshotSteps)
  }

  function startCapture(url: string) {
    if (mode !== 'url' || analyzing) return
    setPendingUrl(url)
    const selected = currentViewport()
    void runAudit(() => captureAudit(url, selected.size), urlSteps)
  }

  function retry() {
    if (mode === 'url') {
      if (pendingUrl) startCapture(pendingUrl)
      return
    }
    startAnalysis()
  }

  function selectFile(nextFile: File) {
    setFile(nextFile)
    setError(undefined)
    setFileError(undefined)
  }

  const steps = mode === 'url' ? urlSteps : screenshotSteps
  const canAnalyze = mode === 'screenshot' && Boolean(file) && !analyzing
  const canRetry = mode === 'url' ? Boolean(pendingUrl) : Boolean(file)

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] animate-fade-in-up">
      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Input source"
            subtitle="Choose how Pixel Plot should receive the interface"
          />
          <div className="p-5">
            <Tabs<Mode>
              label="Input source"
              className="mb-5"
              value={mode}
              onChange={(next) => {
                setMode(next)
                setError(undefined)
              }}
              items={[
                { id: 'screenshot', label: 'Screenshot', icon: <IconImage />, disabled: analyzing },
                { id: 'url', label: 'Public URL', icon: <IconLink />, disabled: analyzing },
              ]}
            />

            {mode === 'screenshot' ? (
              file ? (
                <ImagePreview
                  file={file}
                  onRemove={() => {
                    if (!analyzing) setFile(null)
                  }}
                />
              ) : (
                <Dropzone onSelect={selectFile} error={fileError} onError={setFileError} />
              )
            ) : (
              <UrlForm onSubmit={startCapture} submitting={analyzing} disabled={analyzing} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Viewport" subtitle="Reference size recorded with the audit" />
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            {viewports.map((option) => {
              const selected = viewport === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setViewport(option.id)}
                  disabled={analyzing}
                  className={cn(
                    'focus-ring group relative flex flex-col gap-3 rounded-control border p-4 text-left transition-all duration-200 ease-standard disabled:cursor-not-allowed disabled:opacity-60',
                    selected
                      ? 'border-brand-500/70 bg-brand-50 shadow-glow'
                      : 'border-line bg-surface hover:-translate-y-0.5 hover:border-brand-500/40 hover:bg-surface-raised',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'flex h-8 w-10 items-center justify-center rounded-md border',
                        selected
                          ? 'border-brand-500/40 bg-brand/10 text-brand-600'
                          : 'border-line bg-canvas text-ink-faint',
                      )}
                    >
                      <span className={cn('border', selected ? 'border-brand-600' : 'border-current', option.frame)} />
                    </span>
                    {selected ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white">
                        <IconCheck className="text-[11px]" />
                      </span>
                    ) : null}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-soft">{option.size}</span>
                  </span>
                  {option.hint ? (
                    <span className="w-fit rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-200">
                      {option.hint}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="sticky top-24">
          <CardHeader title="Run analysis" subtitle="Analyze the selected input" />
          <div className="space-y-4 p-5">
            <div className="flex items-start gap-2.5 rounded-control bg-canvas px-3 py-2.5 text-xs text-ink-soft">
              <IconShield className="mt-0.5 shrink-0 text-sm text-brand-500" />
              {mode === 'url'
                ? 'The page is rendered in a sandboxed headless browser. Private, loopback, and reserved addresses are blocked.'
                : 'Screenshots are stored outside public folders. Generated feedback is advisory and may contain false positives.'}
            </div>

            <dl className="rounded-control border border-line bg-canvas px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-soft">Source</dt>
                <dd className="min-w-0 truncate font-medium text-ink">
                  {mode === 'url'
                    ? pendingUrl || 'Public URL above'
                    : file?.name ?? 'No screenshot selected'}
                </dd>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-soft">Viewport</dt>
                <dd className="font-medium text-ink">
                  {currentViewport().label} · {currentViewport().size}
                </dd>
              </div>
            </dl>

            {analyzing ? (
              <div className="space-y-3" role="status" aria-live="polite">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink">
                    {steps[Math.min(step, steps.length - 1)]}
                  </span>
                  <span className="tabular text-ink-soft">
                    {Math.min(step + 1, steps.length)}/{steps.length}
                  </span>
                </div>
                <ProgressBar
                  value={((Math.min(step, steps.length - 1) + 1) / steps.length) * 100}
                  label="Analysis progress"
                  className="h-1.5"
                />
                <ol className="space-y-2.5">
                  {steps.map((label, index) => {
                    const done = index < step
                    const active = index === step
                    return (
                      <li key={label} className="flex items-center gap-2.5 text-sm">
                        <span
                          className={cn(
                            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                            done
                              ? 'bg-low text-canvas'
                              : active
                                ? 'bg-brand text-white'
                                : 'border border-line bg-canvas text-ink-faint',
                          )}
                        >
                          {done ? (
                            <IconCheck className="text-xs" />
                          ) : active ? (
                            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <span
                          className={cn(
                            'leading-snug',
                            done
                              ? 'text-ink-soft'
                              : active
                                ? 'font-medium text-ink'
                                : 'text-ink-faint',
                          )}
                        >
                          {label}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ) : mode === 'url' ? (
              <p className="flex items-start gap-1.5 text-xs text-ink-soft">
                <IconAlert className="mt-0.5 shrink-0 text-sm" />
                Enter a public page address above and press Capture. Only http and https pages are
                supported.
              </p>
            ) : (
              <Button
                size="lg"
                className="w-full"
                disabled={!canAnalyze}
                icon={<IconUpload />}
                onClick={startAnalysis}
              >
                Run analysis
              </Button>
            )}

            {!canAnalyze && !analyzing && mode === 'screenshot' ? (
              <p className="flex items-center gap-1.5 text-xs text-ink-soft">
                <IconAlert className="text-sm" />
                Add a screenshot to continue.
              </p>
            ) : null}

            {error ? (
              <Alert tone="danger">
                <p>{error}</p>
                {canRetry ? (
                  <Button variant="secondary" size="sm" className="mt-2" onClick={retry}>
                    Retry analysis
                  </Button>
                ) : null}
              </Alert>
            ) : null}
          </div>
        </Card>

        <Card className="page-panel p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-500">
              <IconSparkles className="text-lg" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">What you will get</p>
              <p className="text-[11px] text-ink-soft">Evidence-linked, human-reviewable output</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-ink-soft">
            {[
              'Validated findings across six categories',
              'Severity, confidence and impact for each issue',
              'Transparent priority score and recommendations',
              'Comparison with earlier completed analyses',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <IconCheck aria-hidden="true" className="mt-0.5 shrink-0 text-low" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
