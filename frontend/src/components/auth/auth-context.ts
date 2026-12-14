import { createContext, useContext } from 'react'
import type { AuthUser } from '@/types/auth'

export interface AuthContextValue {
  user: AuthUser | null
  setupRequired: boolean
  signupEnabled: boolean
  loading: boolean
  error?: string
  login: (email: string, password: string) => Promise<AuthUser>
  setup: (input: {
    email: string
    password: string
    displayName: string
  }) => Promise<AuthUser>
  signup: (input: {
    email: string
    password: string
    displayName: string
  }) => Promise<AuthUser>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
