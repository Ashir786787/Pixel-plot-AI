import { lazy } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthLoadingScreen } from '@/components/auth/AuthShell'
import { AuthProvider } from '@/components/auth/AuthProvider'
import { useAuth } from '@/components/auth/auth-context'
import { AppShell } from '@/components/layout/AppShell'

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const NewAuditPage = lazy(() =>
  import('@/pages/NewAuditPage').then((module) => ({ default: module.NewAuditPage })),
)
const ProjectsPage = lazy(() =>
  import('@/pages/ProjectsPage').then((module) => ({ default: module.ProjectsPage })),
)
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((module) => ({ default: module.HistoryPage })),
)
const ComparePage = lazy(() =>
  import('@/pages/ComparePage').then((module) => ({ default: module.ComparePage })),
)
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((module) => ({ default: module.ReportsPage })),
)
const AuditReportPage = lazy(() =>
  import('@/pages/AuditReportPage').then((module) => ({ default: module.AuditReportPage })),
)
const ModulePage = lazy(() =>
  import('@/pages/ModulePage').then((module) => ({ default: module.ModulePage })),
)
const CompetitorPage = lazy(() =>
  import('@/pages/CompetitorPage').then((module) => ({ default: module.CompetitorPage })),
)
const DesignLabPage = lazy(() =>
  import('@/pages/DesignLabPage').then((module) => ({ default: module.DesignLabPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)
const AdminUsersPage = lazy(() =>
  import('@/pages/AdminUsersPage').then((module) => ({ default: module.AdminUsersPage })),
)
const DesignSystemPage = lazy(() =>
  import('@/pages/DesignSystemPage').then((module) => ({ default: module.DesignSystemPage })),
)
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((module) => ({ default: module.LoginPage })),
)
const SetupPage = lazy(() =>
  import('@/pages/SetupPage').then((module) => ({ default: module.SetupPage })),
)
const SignupPage = lazy(() =>
  import('@/pages/SignupPage').then((module) => ({ default: module.SignupPage })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
)

function RequireAuth() {
  const { user, setupRequired, loading } = useAuth()
  const location = useLocation()

  if (loading) return <AuthLoadingScreen />
  if (setupRequired) return <Navigate to="/setup" replace />
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}

function RequireAdmin() {
  const { user } = useAuth()
  if (user?.role !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route path="setup" element={<SetupPage />} />
          <Route path="signup" element={<SignupPage />} />
          <Route element={<RequireAuth />}>
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="new" element={<NewAuditPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="compare" element={<ComparePage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="audits/:auditId" element={<AuditReportPage />} />
              <Route path="modules/competitors" element={<CompetitorPage />} />
              <Route path="modules/design-lab" element={<DesignLabPage />} />
              <Route path="modules/:moduleId" element={<ModulePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route element={<RequireAdmin />}>
                <Route path="admin/users" element={<AdminUsersPage />} />
              </Route>
              <Route path="design-system" element={<DesignSystemPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
