import { useState, type ReactNode } from 'react'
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
import { cn } from '@/utils/cn'

type Mode = 'screenshot' | 'url'

const viewports = [
  { id: 'desktop', label: 'Desktop', size: '1440 x 900' },
  { id: 'tablet', label: 'Tablet', size: '834 x 1112' },
  { id: 'mobile', label: 'Mobile', size: '390 x 844' },
]

const steps = [
  'Validating image',
  'Sending to vision model',
  'Validating structured output',
  'Scoring and prioritizing findings',
]

export function NewAuditPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('screenshot')
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string>()
  const [viewport, setViewport] = useState('desktop')
  const [analyzing, setAnalyzing] = useState(false)
  const [step, setStep] = useState(0)

  function startAnalysis() {
    setAnalyzing(true)
    setStep(0)
    let current = 0
    const interval = setInterval(() => {
      current += 1
      if (current >= steps.length) {
        clearInterval(interval)
        navigate('/audits/aud-1042')
        return
      }
      setStep(current)
    }, 650)
  }

  const canAnalyze = mode === 'screenshot' ? Boolean(file) : true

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
                onClick={() => setMode('screenshot')}
                icon={<IconImage />}
              >
                Screenshot
              </TabButton>
              <TabButton
                active={mode === 'url'}
                onClick={() => setMode('url')}
                icon={<IconLink />}
              >
                Public URL
              </TabButton>
            </div>

            {mode === 'screenshot' ? (
              file ? (
                <ImagePreview file={file} onRemove={() => setFile(null)} />
              ) : (
                <Dropzone onSelect={setFile} error={fileError} onError={setFileError} />
              )
            ) : (
              <UrlForm onSubmit={() => startAnalysis()} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Viewport" subtitle="Reference size recorded with the audit" />
          <div className="flex flex-wrap gap-3 p-5">
            {viewports.map((option) => (
              <button
                key={option.id}
                onClick={() => setViewport(option.id)}
                className={cn(
                  'focus-ring rounded-lg border px-4 py-3 text-left transition-colors',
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
              Screenshots are stored outside public folders. Generated feedback is advisory and may
              contain false positives.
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

            {!canAnalyze && !analyzing ? (
              <p className="flex items-center gap-1.5 text-xs text-ink-soft">
                <IconAlert className="text-sm" />
                Add a screenshot to continue.
              </p>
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
  onClick,
  icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'focus-ring inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
        active ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink',
      )}
    >
      <span className="text-base">{icon}</span>
      {children}
    </button>
  )
}
