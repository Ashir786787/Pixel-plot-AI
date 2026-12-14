import { useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Dropdown } from '@/components/ui/Dropdown'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/toast-context'
import { Tooltip } from '@/components/ui/Tooltip'
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconCode,
  IconGrid,
  IconImage,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSparkles,
} from '@/components/ui/icons'

type DemoTab = 'tokens' | 'components'

const palette = [
  { name: 'Canvas', token: 'canvas', value: '#0B0D14', className: 'bg-canvas border-line' },
  { name: 'Panel', token: 'panel', value: '#111522', className: 'bg-panel border-line' },
  { name: 'Card', token: 'surface', value: '#171C2B', className: 'bg-surface border-line' },
  { name: 'Border', token: 'line', value: '#293247', className: 'bg-line border-line' },
  { name: 'Primary fill', token: 'brand', value: '#7C3AED', className: 'bg-brand border-brand' },
  { name: 'Violet accent', token: 'brand-500', value: '#8B5CF6', className: 'bg-brand-500 border-brand-500' },
  { name: 'Info blue', token: 'blue', value: '#38BDF8', className: 'bg-blue border-blue' },
  { name: 'Success', token: 'success', value: '#22C55E', className: 'bg-success border-success' },
  { name: 'Warning', token: 'warning', value: '#F59E0B', className: 'bg-warning border-warning' },
  { name: 'Danger', token: 'danger', value: '#EF4444', className: 'bg-danger border-danger' },
]

export function DesignSystemPage() {
  const { showToast } = useToast()
  const [tab, setTab] = useState<DemoTab>('tokens')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [menuMessage, setMenuMessage] = useState('No menu action selected yet.')

  return (
    <div className="space-y-6 animate-fade-in-up">
      <section className="rounded-card border border-line bg-panel p-6 lg:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-200">
          <IconSparkles aria-hidden="true" className="text-brand-500" />
          Stage 1 design foundation
        </span>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink lg:text-3xl">
          Pixel Plot design system
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Tokens and reusable primitives used across the workspace. This page is a live reference,
          not sample analysis data. The primary action fill uses <code>#7C3AED</code> so white text
          meets WCAG AA; the blueprint violet <code>#8B5CF6</code> remains the accent token.
        </p>
      </section>

      <Tabs<DemoTab>
        label="Design system sections"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'tokens', label: 'Tokens & type', icon: <IconGrid /> },
          { id: 'components', label: 'Components', icon: <IconCode /> },
        ]}
      />

      {tab === 'tokens' ? (
        <>
          <Card>
            <CardHeader title="Colour tokens" subtitle="Dark-first palette with semantic aliases" />
            <CardBody>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {palette.map((item) => (
                  <div key={item.token} className="rounded-control border border-line p-2">
                    <div className={`h-14 rounded-md border ${item.className}`} />
                    <p className="mt-2 text-sm font-medium text-ink">{item.name}</p>
                    <p className="font-mono text-[11px] text-ink-soft">--color-{item.token}</p>
                    <p className="font-mono text-[11px] text-ink-faint">{item.value}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Typography scale" subtitle="Inter with tabular numerals for scores" />
              <CardBody className="space-y-4">
                <p className="text-3xl font-bold tracking-tight text-ink">Page heading · 30px</p>
                <p className="text-xl font-semibold tracking-tight text-ink">Section heading · 20px</p>
                <p className="text-base text-ink">Body text · 16px with a comfortable line height.</p>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Secondary body and descriptions · 14px. Metadata uses 12–13px.
                </p>
                <p className="text-xs text-ink-faint">Metadata · 12px</p>
                <p className="tabular text-2xl font-bold text-ink">98.4 · 72 · 41</p>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Shape, elevation and motion" subtitle="Restrained by default" />
              <CardBody className="space-y-4 text-sm text-ink-soft">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-control border border-line bg-canvas px-3 py-2 text-ink">
                    Control · 10px
                  </span>
                  <span className="rounded-card border border-line bg-canvas px-3 py-2 text-ink">
                    Card · 14px
                  </span>
                  <span className="rounded-full border border-line bg-canvas px-3 py-2 text-ink">
                    Pill
                  </span>
                </div>
                <p>
                  Small interactions use 160–200ms; panel and dialog entrances use 280ms. Movement is
                  disabled when the operating system requests reduced motion.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="success" dot="bg-success">
                    Reduced motion supported
                  </Badge>
                  <Badge tone="info" dot="bg-blue">
                    Visible focus
                  </Badge>
                  <Badge tone="warning" dot="bg-warning">
                    WCAG AA contrast
                  </Badge>
                </div>
              </CardBody>
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Buttons" subtitle="Hover, pressed, focus, disabled and loading" />
              <CardBody className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button icon={<IconArrowRight />}>Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger">Danger</Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm">Small</Button>
                  <Button size="md">Medium</Button>
                  <Button size="lg">Large</Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button loading>Working…</Button>
                  <Button variant="secondary" disabled>
                    Disabled
                  </Button>
                  <Button variant="secondary" icon={<IconPlus />}>
                    With icon
                  </Button>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Badges and tooltips" subtitle="Status is always labelled" />
              <CardBody className="space-y-5">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="neutral">Neutral</Badge>
                  <Badge tone="brand">Brand</Badge>
                  <Badge tone="info">Info</Badge>
                  <Badge tone="success" dot="bg-low">
                    Passed
                  </Badge>
                  <Badge tone="warning" dot="bg-medium">
                    Warning
                  </Badge>
                  <Badge tone="danger" dot="bg-critical">
                    Critical
                  </Badge>
                </div>
                <div className="flex items-center gap-3">
                  <Tooltip content="Tooltips appear on hover and keyboard focus">
                    <Button variant="secondary" size="sm">
                      Focus or hover me
                    </Button>
                  </Tooltip>
                  <span className="text-xs text-ink-soft">
                    Keyboard focus triggers the same tooltip as hover.
                  </span>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Inputs" subtitle="Labels, hints, errors and disabled states" />
              <CardBody className="space-y-4">
                <Input
                  label="Page URL"
                  placeholder="https://example.com"
                  hint="Only public http and https pages are supported."
                  startIcon={<IconSearch />}
                />
                <Input
                  label="Workspace name"
                  defaultValue="Local workspace"
                  error="This name is already in use."
                />
                <Input label="Read-only value" defaultValue="Stage 1" disabled />
                <Select label="Reference viewport" defaultValue="desktop">
                  <option value="desktop">Desktop · 1440 × 900</option>
                  <option value="tablet">Tablet · 834 × 1112</option>
                  <option value="mobile">Mobile · 390 × 844</option>
                </Select>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => showToast('This is a live toast notification.', 'info')}
                >
                  Show toast
                </Button>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Alerts" subtitle="Inline feedback with role announcements" />
              <CardBody className="space-y-3">
                <Alert tone="info" title="Informational">
                  URL capture runs against public pages only.
                </Alert>
                <Alert tone="success" title="Completed">
                  The analysis finished and the report is ready.
                </Alert>
                <Alert tone="warning" title="Partial result">
                  One page could not be captured; successful pages were kept.
                </Alert>
                {dismissed ? (
                  <p className="text-xs text-ink-soft">Dismissible alert hidden for this session.</p>
                ) : (
                  <Alert tone="danger" title="Action failed" onDismiss={() => setDismissed(true)}>
                    The provider did not return a valid response.
                  </Alert>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Dropdown, dialog and tabs" subtitle="Real controls, real actions" />
              <CardBody className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Dropdown
                    label="Example menu"
                    trigger={
                      <span className="inline-flex items-center gap-2 text-sm text-ink">
                        <IconSettings aria-hidden="true" className="text-base text-ink-faint" />
                        Open menu
                      </span>
                    }
                    triggerClassName="border border-line bg-surface px-3 py-2"
                    items={[
                      {
                        id: 'overview',
                        label: 'Overview',
                        icon: <IconGrid />,
                        onSelect: () => setMenuMessage('Overview selected.'),
                      },
                      {
                        id: 'history',
                        label: 'Analysis history',
                        icon: <IconClock />,
                        onSelect: () => setMenuMessage('Analysis history selected.'),
                      },
                      {
                        id: 'settings',
                        label: 'Settings',
                        icon: <IconSettings />,
                        onSelect: () => setMenuMessage('Settings selected.'),
                      },
                    ]}
                  />
                  <Button variant="secondary" onClick={() => setDialogOpen(true)}>
                    Open dialog
                  </Button>
                </div>
                <p className="text-xs text-ink-soft">{menuMessage}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">Tabs support arrow keys</Badge>
                  <Badge tone="neutral">Dialogs trap focus</Badge>
                  <Badge tone="neutral">Menus close on Escape</Badge>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Loading and empty states" subtitle="Skeletons avoid layout shift" />
              <CardBody className="space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-control" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-2.5 w-1/3" />
                  </div>
                </div>
                <EmptyState
                  icon={<IconImage />}
                  title="No capture yet"
                  description="Upload a screenshot or capture a public URL to create the first analysis."
                  action={<Button icon={<IconPlus />}>New analysis</Button>}
                />
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Interaction notes" subtitle="What every component must guarantee" />
            <CardBody>
              <ul className="grid gap-2 text-sm text-ink-soft sm:grid-cols-2">
                {[
                  'Every control has an accessible name and visible focus.',
                  'Destructive actions use a confirmation dialog.',
                  'Loading buttons expose aria-busy and stay disabled.',
                  'Errors are announced and never rely on colour alone.',
                  'Motion is removed under prefers-reduced-motion.',
                  'Empty states explain the next available action.',
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <IconCheck aria-hidden="true" className="mt-0.5 shrink-0 text-low" />
                    {item}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Confirm an action"
        description="Dialogs move focus inside, trap Tab and restore focus when they close."
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => setDialogOpen(false)} icon={<IconCheck />}>
              Confirm
            </Button>
          </>
        }
      >
        <p className="flex items-start gap-2 text-sm text-ink-soft">
          <IconAlert aria-hidden="true" className="mt-0.5 shrink-0 text-medium" />
          This example does not delete anything. It demonstrates focus management and keyboard
          dismissal.
        </p>
      </Dialog>
    </div>
  )
}
