import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AuthLoadingScreen, AuthShell } from '@/components/auth/AuthShell'
import { useAuth } from '@/components/auth/auth-context'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { IconArrowRight, IconEye, IconEyeOff } from '@/components/ui/icons'
import { ApiError } from '@/services/api'

export function SignupPage() {
  const { user, setupRequired, signupEnabled, loading, signup } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <AuthLoadingScreen />
  if (setupRequired) return <Navigate to="/setup" replace />
  if (user) return <Navigate to="/" replace />
  if (!signupEnabled) return <Navigate to="/login" replace />

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError(undefined)
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await signup({ email, password, displayName })
      navigate('/', { replace: true })
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'The account could not be created. Try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Self-service signup"
      title="Create your member account"
      subtitle="Your analyses stay private to your account. An admin can change your role later."
      footer={
        <p className="text-center text-sm text-ink-soft">
          Already have an account?{' '}
          <Link
            to="/login"
            className="focus-ring rounded-sm font-semibold text-brand-200 underline-offset-4 transition-colors hover:text-brand-100 hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Input
          label="Your name"
          name="displayName"
          autoComplete="name"
          placeholder="e.g. Alex Morgan"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          required
          autoFocus
        />
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use at least 8 characters. You can change it later in settings."
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          endIcon={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-ink-faint transition-colors hover:text-ink"
            >
              {showPassword ? <IconEyeOff /> : <IconEye />}
            </button>
          }
        />
        <Input
          label="Confirm password"
          type={showPassword ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
        />
        <Button
          type="submit"
          className="w-full"
          loading={submitting}
          icon={<IconArrowRight />}
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <div className="mt-6 rounded-control border border-line bg-canvas p-4 text-xs leading-relaxed text-ink-soft">
        Member accounts only see their own analyses. You can change your password or
        delete your account at any time from settings.
      </div>
    </AuthShell>
  )
}
