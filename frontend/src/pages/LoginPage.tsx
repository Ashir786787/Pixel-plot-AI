import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthLoadingScreen, AuthShell } from '@/components/auth/AuthShell'
import { useAuth } from '@/components/auth/auth-context'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { IconArrowRight, IconEye, IconEyeOff } from '@/components/ui/icons'
import { ApiError } from '@/services/api'

export function LoginPage() {
  const { user, setupRequired, signupEnabled, loading, error: statusError, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <AuthLoadingScreen />
  if (setupRequired) return <Navigate to="/setup" replace />
  if (user) return <Navigate to="/" replace />

  const from = (location.state as { from?: string } | null)?.from

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError(undefined)
    setSubmitting(true)
    try {
      await login(email, password)
      navigate(from && from !== '/login' ? from : '/', { replace: true })
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : 'Sign in failed. Try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to Pixel Plot"
      subtitle="Use your workspace account to open your analyses."
      footer={
        signupEnabled ? (
          <p className="text-center text-sm text-ink-soft">
            New to this workspace?{' '}
            <Link
              to="/signup"
              className="focus-ring rounded-sm font-semibold text-brand-200 underline-offset-4 transition-colors hover:text-brand-100 hover:underline"
            >
              Create an account
            </Link>
          </p>
        ) : undefined
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {statusError ? <Alert tone="danger">{statusError}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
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
          autoFocus
        />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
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
        <Button
          type="submit"
          className="w-full"
          loading={submitting}
          icon={<IconArrowRight />}
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  )
}
