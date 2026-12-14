import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext } from '@/components/auth/auth-context'
import {
  ApiError,
  getAuthStatus,
  login as loginRequest,
  logout as logoutRequest,
  setupWorkspace,
  signup as signupRequest,
} from '@/services/api'
import type { AuthUser } from '@/types/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [signupEnabled, setSignupEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()

  const refresh = useCallback(async () => {
    try {
      const status = await getAuthStatus()
      setUser(status.user ?? null)
      setSetupRequired(status.setupRequired)
      setSignupEnabled(status.signupEnabled)
      setError(undefined)
    } catch (caught) {
      setUser(null)
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not reach the PixelPilot backend.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    getAuthStatus()
      .then((status) => {
        if (!active) return
        setUser(status.user ?? null)
        setSetupRequired(status.setupRequired)
        setSignupEnabled(status.signupEnabled)
        setError(undefined)
      })
      .catch((caught) => {
        if (!active) return
        setUser(null)
        setError(
          caught instanceof ApiError
            ? caught.message
            : 'Could not reach the PixelPilot backend.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null)
    }
    window.addEventListener('pixelplot:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('pixelplot:unauthorized', handleUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const session = await loginRequest(email, password)
    setUser(session.user)
    setSetupRequired(false)
    setError(undefined)
    return session.user
  }, [])

  const signup = useCallback(
    async (input: { email: string; password: string; displayName: string }) => {
      const session = await signupRequest(input)
      setUser(session.user)
      setSetupRequired(false)
      setSignupEnabled(false)
      setError(undefined)
      return session.user
    },
    [],
  )

  const setup = useCallback(
    async (input: { email: string; password: string; displayName: string }) => {
      const session = await setupWorkspace(input)
      setUser(session.user)
      setSetupRequired(false)
      setError(undefined)
      return session.user
    },
    [],
  )

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } catch {
      // Clearing the local session is still the right outcome.
    }
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      setupRequired,
      signupEnabled,
      loading,
      error,
      login,
      setup,
      signup,
      logout,
      refresh,
    }),
    [
      user,
      setupRequired,
      signupEnabled,
      loading,
      error,
      login,
      setup,
      signup,
      logout,
      refresh,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
