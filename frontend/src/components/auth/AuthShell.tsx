import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { IconCheck, IconShield, IconSparkles } from '@/components/ui/icons'
import { Logo } from '@/components/layout/Logo'

const highlights = [
  'Screenshot and public-URL audits in one workspace',
  'Evidence-linked findings with review status',
  'Private analyses per member account',
]

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-canvas">
      <div aria-hidden="true" className="app-ambient" />
      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_minmax(0,430px)] lg:px-8">
        <section className="hidden lg:block">
          <Logo />
          <p className="mt-12 inline-flex items-center gap-2 rounded-full border border-brand-500/25 bg-brand-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-200">
            <IconSparkles aria-hidden="true" />
            Pixel Plot workspace
          </p>
          <h1 className="mt-5 max-w-xl text-4xl font-bold leading-[1.1] tracking-tight text-ink">
            Design feedback that stays attached to the evidence.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink-soft">
            Run AI-assisted UI/UX audits, review prioritised findings, and keep a
            private history for every member of the workspace.
          </p>
          <ul className="mt-8 space-y-3">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-ink-soft">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand-500/25 bg-brand-50 text-brand-600">
                  <IconCheck aria-hidden="true" className="text-xs" />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex max-w-md items-start gap-3 rounded-card border border-line bg-surface/60 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-50 text-brand-600">
              <IconShield aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-ink-soft">
              Model credentials stay in backend environment variables. Members
              never see provider keys or another member&apos;s analyses.
            </p>
          </div>
        </section>

        <main className="w-full">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <Card className="page-panel p-6 sm:p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
              {eyebrow}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{subtitle}</p>
            <div className="mt-6">{children}</div>
            {footer ? <div className="mt-6">{footer}</div> : null}
          </Card>
          <p className="mt-5 text-center text-xs leading-relaxed text-ink-faint">
            Analyses stay private to your account, and model credentials never reach
            the browser.
          </p>
        </main>
      </div>
    </div>
  )
}

export function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex min-h-screen items-center justify-center bg-canvas"
    >
      <div aria-hidden="true" className="app-ambient" />
      <div className="relative flex flex-col items-center gap-4">
        <Logo />
        <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        <span className="text-xs text-ink-soft">Checking your session…</span>
      </div>
    </div>
  )
}
