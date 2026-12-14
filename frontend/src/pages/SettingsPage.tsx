import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/components/auth/auth-context'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/toast-context'
import {
  IconArrowRight,
  IconCode,
  IconEye,
  IconEyeOff,
  IconGrid,
  IconKey,
  IconLogout,
  IconShield,
  IconSparkles,
  IconTrash,
  IconUsers,
} from '@/components/ui/icons'
import { ApiError, changePassword, deleteMyAccount, getHealth, type HealthStatus } from '@/services/api'
import { formatDate } from '@/utils/formatters'

const stack = [
  'React 19 + Vite + TypeScript',
  'Pixel Plot dark design system (Tailwind tokens)',
  'FastAPI + Pydantic backend',
  'SQLite persistence (MVP)',
  'Playwright guarded URL capture',
  'axe-core accessibility checks',
]

function message(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback
}

export function SettingsPage() {
  const { showToast } = useToast()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'

  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(isAdmin)
  const [reloadKey, setReloadKey] = useState(0)

  const [passwordOpen, setPasswordOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [passwordError, setPasswordError] = useState<string>()
  const [savingPassword, setSavingPassword] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState<string>()
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    getHealth()
      .then((value) => {
        if (!active) return
        setHealth(value)
        if (reloadKey > 0) {
          showToast(
            value.visionReady
              ? 'Provider connection is ready.'
              : 'Provider is reachable but needs an API key for live analysis.',
            value.visionReady ? 'success' : 'info',
          )
        }
      })
      .catch((caught) => {
        if (!active) return
        setError(message(caught, 'Provider status could not be checked.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isAdmin, reloadKey, showToast])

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

  function closePasswordDialog() {
    if (savingPassword) return
    setPasswordOpen(false)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPasswordError(undefined)
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingPassword) return
    setPasswordError(undefined)
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The two new passwords do not match.')
      return
    }
    setSavingPassword(true)
    try {
      await changePassword(currentPassword, newPassword)
      showToast('Password updated. Other sessions were signed out.')
      closePasswordDialog()
    } catch (caught) {
      setPasswordError(message(caught, 'The password could not be changed.'))
    } finally {
      setSavingPassword(false)
    }
  }

  async function handleDeleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (deleting) return
    setDeleteError(undefined)
    setDeleting(true)
    try {
      await deleteMyAccount(deletePassword)
      showToast('Your account was deleted.', 'info')
      await logout()
      navigate('/login', { replace: true })
    } catch (caught) {
      setDeleteError(message(caught, 'The account could not be deleted.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Card className="page-panel p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-600">
              <IconShield aria-hidden="true" className="text-xl" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-ink">
                  {user?.displayName ?? 'Your account'}
                </h2>
                <Badge tone={isAdmin ? 'brand' : 'neutral'}>
                  {isAdmin ? 'Admin' : 'Member'}
                </Badge>
              </div>
              <p className="mt-0.5 truncate text-sm text-ink-soft">{user?.email}</p>
              {user ? (
                <p className="mt-1 text-[11px] text-ink-faint">
                  Member since {formatDate(user.createdAt)}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={<IconKey />}
              onClick={() => {
                setPasswordError(undefined)
                setPasswordOpen(true)
              }}
            >
              Change password
            </Button>
            <Button
              variant="ghost"
              icon={<IconLogout />}
              onClick={() => {
                void logout().then(() => navigate('/login', { replace: true }))
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </Card>

      {user && isAdmin ? (
        <Link
          to="/admin/users"
          className="focus-ring flex items-center gap-3 rounded-card border border-line bg-surface p-4 text-sm transition-colors hover:border-brand-500/40 hover:bg-surface-raised"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-50 text-brand-600">
            <IconUsers aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">User management</span>
            <span className="block text-xs text-ink-soft">
              Add members, reset passwords, and remove accounts.
            </span>
          </span>
          <IconArrowRight aria-hidden="true" className="shrink-0 text-ink-faint" />
        </Link>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {isAdmin ? (
          <Card className="min-w-0">
            <CardHeader
              title="Model provider"
              subtitle="Admin only · calls are made from the backend"
              action={<IconSparkles className="text-lg text-brand-500" />}
            />
            <div className="divide-y divide-line-soft">
              {providerRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span className="text-sm text-ink-soft">{row.label}</span>
                  <span className="min-w-0 max-w-[60%] truncate text-right text-sm font-medium text-ink">
                    {row.value}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="text-sm text-ink-soft">Status</span>
                {error ? (
                  <Badge tone="danger" dot="bg-critical">
                    Unavailable
                  </Badge>
                ) : health?.visionReady ? (
                  <Badge tone="success" dot="bg-low">
                    Connected
                  </Badge>
                ) : (
                  <Badge tone="warning" dot="bg-medium">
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
                <Alert tone="danger" className="mt-3">
                  {error}
                </Alert>
              ) : null}
            </div>
          </Card>
        ) : null}

        <Card className="min-w-0">
          <CardHeader
            title="Privacy & responsible use"
            subtitle="How inputs and outputs are handled"
            action={<IconShield className="text-lg text-ink-faint" />}
          />
          <ul className="space-y-3 p-5 text-sm text-ink-soft">
            <li>API keys are stored only in backend environment variables, never in the browser.</li>
            <li>Uploaded screenshots are stored outside public static folders.</li>
            <li>Analyses are private to your account unless you are a workspace admin.</li>
            <li>Generated code is shown for review and never executed automatically.</li>
            <li>Findings are advisory and require human confirmation before acting.</li>
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Project information" subtitle="Pixel Plot — website audit platform" />
        <div className="grid gap-6 p-5 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Technology stack
            </p>
            <ul className="mt-3 space-y-2">
              {stack.map((item) => (
                <li key={item} className="flex items-center gap-2 text-sm text-ink">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-control bg-canvas p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Model disclaimer
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Pixel Plot provides AI-assisted design feedback. It does not replace professional
              usability research, guarantee conversion improvements, or verify functionality from a
              screenshot alone.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Design system"
          subtitle="Stage 1 design foundation for the Pixel Plot workspace"
          action={<IconGrid className="text-lg text-ink-faint" />}
        />
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
            Inspect the colour tokens, typography, form controls, alerts, tabs, dialogs and
            interaction states that the rest of the product is built on.
          </p>
          <Link to="/design-system" className="shrink-0">
            <Button variant="secondary" icon={<IconArrowRight />}>
              Open design system
            </Button>
          </Link>
        </CardBody>
      </Card>

      <Card className="border-critical/25">
        <CardHeader
          title="Delete account"
          subtitle="This cannot be undone"
          action={<IconTrash className="text-lg text-critical" />}
        />
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
            {isAdmin
              ? 'Your analyses move to another admin. If you are the only admin, add another admin first.'
              : 'Your analyses move to the workspace admin, then your account and sessions are removed.'}
          </p>
          <Button
            variant="danger"
            className="shrink-0"
            icon={<IconTrash />}
            onClick={() => {
              setDeletePassword('')
              setDeleteError(undefined)
              setDeleteOpen(true)
            }}
          >
            Delete my account
          </Button>
        </CardBody>
      </Card>

      <Dialog
        open={passwordOpen}
        onClose={closePasswordDialog}
        title="Change your password"
        description="Your other sessions are signed out after the change."
      >
        <form className="space-y-4" onSubmit={handleChangePassword} noValidate>
          {passwordError ? <Alert tone="danger">{passwordError}</Alert> : null}
          <Input
            label="Current password"
            type={showPasswords ? 'text' : 'password'}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            autoFocus
            endIcon={
              <button
                type="button"
                onClick={() => setShowPasswords((value) => !value)}
                aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-ink-faint transition-colors hover:text-ink"
              >
                {showPasswords ? <IconEyeOff /> : <IconEye />}
              </button>
            }
          />
          <Input
            label="New password"
            type={showPasswords ? 'text' : 'password'}
            autoComplete="new-password"
            hint="At least 8 characters."
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
          <Input
            label="Confirm new password"
            type={showPasswords ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={closePasswordDialog} disabled={savingPassword}>
              Cancel
            </Button>
            <Button type="submit" loading={savingPassword} icon={<IconKey />}>
              {savingPassword ? 'Saving…' : 'Update password'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          if (!deleting) setDeleteOpen(false)
        }}
        title="Delete your account?"
        description={
          isAdmin
            ? 'This removes your account and sessions. Your analyses move to another admin.'
            : 'This removes your account and sessions. Your analyses move to the workspace admin.'
        }
      >
        <form className="space-y-4" onSubmit={handleDeleteAccount} noValidate>
          {deleteError ? <Alert tone="danger">{deleteError}</Alert> : null}
          <Input
            label="Confirm your password"
            type="password"
            autoComplete="current-password"
            value={deletePassword}
            onChange={(event) => setDeletePassword(event.target.value)}
            required
            autoFocus
          />
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={deleting} icon={<IconTrash />}>
              {deleting ? 'Deleting…' : 'Delete account'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
