import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChatWidget } from '@/components/chat/ChatWidget'
import { cn } from '@/utils/cn'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { RouteLoading } from './RouteLoading'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

const SIDEBAR_STORAGE_KEY = 'pixelplot:sidebar-collapsed'

function readCollapsedPreference(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function AppShell() {
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsedPreference)

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed))
    } catch {
      // A blocked storage API should not break navigation.
    }
  }, [collapsed])

  // Close the mobile drawer when the route changes, including browser back.
  // Adjusting state during render avoids an extra pass and keeps the drawer
  // closed before the new route paints.
  const [drawerPath, setDrawerPath] = useState(pathname)
  if (drawerPath !== pathname) {
    setDrawerPath(pathname)
    setSidebarOpen(false)
  }

  return (
    <div className="relative min-h-screen bg-canvas">
      <div aria-hidden="true" className="app-ambient" />
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Sidebar
        open={sidebarOpen}
        collapsed={collapsed}
        onClose={() => setSidebarOpen(false)}
      />
      <div
        className={cn(
          'relative z-10 transition-[padding] duration-200 ease-standard',
          collapsed ? 'lg:pl-20' : 'lg:pl-64',
        )}
      >
        <Topbar
          onMenu={() => setSidebarOpen(true)}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((value) => !value)}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl px-4 py-6 focus:outline-none lg:px-8 lg:py-8"
        >
          <RouteErrorBoundary key={pathname}>
            <Suspense fallback={<RouteLoading />}>
              <Outlet />
            </Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
      <ChatWidget />
    </div>
  )
}
