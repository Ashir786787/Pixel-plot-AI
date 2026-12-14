export type UserRole = 'admin' | 'member'

export interface AuthUser {
  id: string
  email: string
  displayName: string
  role: UserRole
  createdAt: string
}

export interface AuthStatus {
  setupRequired: boolean
  authenticated: boolean
  signupEnabled: boolean
  user?: AuthUser | null
}

export interface AuthSession {
  user: AuthUser
  expiresAt: string
}
