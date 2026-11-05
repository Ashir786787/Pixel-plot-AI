import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dropzone } from '@/components/upload/Dropzone'
import { ImagePreview } from '@/components/upload/ImagePreview'
import { UrlForm } from '@/components/upload/UrlForm'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import {
  IconAlert,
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
  { id: 'desktop', label: 'Desktop', size: '1440 x 900' },
  { id: 'tablet', label: 'Tablet', size: '834 x 1112' },
  { id: 'mobile', label: 'Mobile', size: '390 x 844' },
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
            subtitle="Choose how PixelPilot should receive the interface"
          />
          <div className="p-5">
            <div className="mb-5 inline-flex rounded-lg border border-line bg-canvas p-1">
              <TabButton
                active={mode === 'screenshot'}
                disabled={analyzing}
                onClick={() => {
                  setMode('screenshot')
                  setError(undefined)
                }}
                icon={<IconImage />}
              >
                Screenshot
              </TabButton>
              <TabButton
                active={mode === 'url'}
                disabled={analyzing}
                onClick={() => {
                  setMode('url')
                  setError(undefined)
                }}
                icon={<IconLink />}
              >
                Public URL
              </TabButton>
            </div>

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
          <div className="flex flex-wrap gap-3 p-5">
            {viewports.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setViewport(option.id)}
                disabled={analyzing}
                className={cn(
                  'focus-ring rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                  viewport === option.id
                    ? 'border-brand bg-brand-50'
                    : 'border-line bg-surface hover:border-brand-500',
                )}
              >
                <p className="text-sm font-semibold text-ink">{option.label}</p>
                <p className="text-xs text-ink-soft">{option.size}</p>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="sticky top-24">
          <CardHeader title="Run audit" subtitle="Analyze the selected input" />
          <div className="space-y-4 p-5">
            <div className="flex items-start gap-2.5 rounded-lg bg-canvas px-3 py-2.5 text-xs text-ink-soft">
              <IconShield className="mt-0.5 shrink-0 text-sm text-brand" />
              {mode === 'url'
                ? 'The page is rendered in a sandboxed headless browser. Private, loopback, and reserved addresses are blocked.'
                : 'Screenshots are stored outside public folders. Generated feedback is advisory and may contain false positives.'}
            </div>

            {analyzing ? (
              <div className="space-y-3">
                {steps.map((label, index) => (
                  <div key={label} className="flex items-center gap-2.5 text-sm">
                    <span
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
                        index < step
                          ? 'bg-low text-white'
                          : index === step
                            ? 'bg-brand text-white'
                            : 'bg-line-soft text-ink-faint',
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className={index <= step ? 'text-ink' : 'text-ink-faint'}>{label}</span>
                  </div>
                ))}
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
                Analyze interface
              </Button>
            )}

            {!canAnalyze && !analyzing && mode === 'screenshot' ? (
              <p className="flex items-center gap-1.5 text-xs text-ink-soft">
                <IconAlert className="text-sm" />
                Add a screenshot to continue.
              </p>
            ) : null}

            {error ? (
              <div className="rounded-lg border border-critical/30 bg-critical-soft px-3 py-2.5 text-xs text-critical">
                <p className="flex items-start gap-1.5 font-medium">
                  <IconAlert className="mt-0.5 shrink-0 text-sm" />
                  {error}
                </p>
                {canRetry ? (
                  <button
                    type="button"
                    onClick={retry}
                    className="focus-ring mt-2 rounded-md bg-critical px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                  >
                    Retry audit
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="bg-navy p-5 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <IconSparkles className="text-brand-500" />
            What you will get
          </div>
          <ul className="mt-3 space-y-2 text-xs text-navy-400">
            <li>Validated findings across six categories</li>
            <li>Severity, confidence and impact for each issue</li>
            <li>Transparent priority score and recommendations</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}

function TabButton({
  active,
  disabled,
  onClick,
  icon,
  children,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'focus-ring inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
        active ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <span className="text-base">{icon}</span>
      {children}
    </button>
  )
}
