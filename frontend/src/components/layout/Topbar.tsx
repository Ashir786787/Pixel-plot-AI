import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/components/auth/auth-context'
import { Dropdown } from '@/components/ui/Dropdown'
import { Tooltip } from '@/components/ui/Tooltip'
import {
  IconCode,
  IconCompare,
  IconFileText,
  IconFolder,
  IconGrid,
  IconLogout,
  IconMenu,
  IconPanelLeft,
  IconPlus,
  IconSettings,
  IconUsers,
} from '@/components/ui/icons'
import { getRouteMeta } from '@/config/navigation'
import { cn } from '@/utils/cn'

interface TopbarProps {
  onMenu: () => void
  collapsed: boolean
  onToggleCollapsed: () => void
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'PP'
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function Topbar({ onMenu, collapsed, onToggleCollapsed }: TopbarProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const meta = getRouteMeta(pathname)
  const isAdmin = user?.role === 'admin'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-canvas/85 px-4 backdrop-blur lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Tooltip content="Open navigation">
          <button
            className="focus-ring flex h-11 w-11 items-center justify-center rounded-control text-ink-soft transition-colors hover:bg-surface hover:text-ink lg:hidden"
            onClick={onMenu}
            aria-label="Open navigation"
          >
            <IconMenu className="text-xl" />
          </button>
        </Tooltip>
        <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={collapsed}
            className="focus-ring hidden h-11 w-11 items-center justify-center rounded-control text-ink-soft transition-colors hover:bg-surface hover:text-ink lg:inline-flex"
          >
            <IconPanelLeft
              aria-hidden="true"
              className={cn(
                'text-xl transition-transform duration-200 ease-standard',
                collapsed && 'rotate-180',
              )}
            />
          </button>
        </Tooltip>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-ink">{meta.title}</h1>
          <p className="hidden truncate text-xs text-ink-soft sm:block">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Tooltip content="New analysis">
          <button
            type="button"
            onClick={() => navigate('/new')}
            aria-label="New analysis"
            className="focus-ring hidden h-11 w-11 items-center justify-center rounded-control border border-brand-500/30 bg-brand-50 text-brand-200 transition-colors hover:border-brand-500/60 hover:bg-brand-50/80 sm:inline-flex"
          >
            <IconPlus aria-hidden="true" className="text-lg" />
          </button>
        </Tooltip>
        <Dropdown
          label="Account menu"
          triggerClassName="h-11 border border-line bg-surface/80 py-1 pl-1 pr-2.5 transition-colors hover:border-brand-500/50"
          trigger={
            <>
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-200"
              >
                {initials(user?.displayName ?? 'Pixel Plot')}
              </span>
              <span className="hidden max-w-32 truncate text-xs font-medium text-ink sm:block">
                {user?.displayName ?? 'Local workspace'}
              </span>
            </>
          }
          items={[
            {
              id: 'overview',
              label: 'Overview',
              icon: <IconGrid />,
              onSelect: () => navigate('/'),
            },
            {
              id: 'new',
              label: 'New analysis',
              icon: <IconPlus />,
              onSelect: () => navigate('/new'),
            },
            {
              id: 'projects',
              label: 'My projects',
              icon: <IconFolder />,
              onSelect: () => navigate('/projects'),
            },
            {
              id: 'reports',
              label: 'Reports',
              icon: <IconFileText />,
              onSelect: () => navigate('/reports'),
            },
            {
              id: 'compare',
              label: 'Compare analyses',
              icon: <IconCompare />,
              onSelect: () => navigate('/compare'),
            },
            ...(isAdmin
              ? [
                  {
                    id: 'users',
                    label: 'User management',
                    icon: <IconUsers />,
                    onSelect: () => navigate('/admin/users'),
                  },
                ]
              : []),
            {
              id: 'design-system',
              label: 'Design system',
              icon: <IconCode />,
              onSelect: () => navigate('/design-system'),
            },
            {
              id: 'settings',
              label: 'Account & settings',
              icon: <IconSettings />,
              onSelect: () => navigate('/settings'),
            },
            {
              id: 'logout',
              label: 'Sign out',
              icon: <IconLogout />,
              onSelect: () => {
                void logout().then(() => navigate('/login', { replace: true }))
              },
            },
          ]}
        />
      </div>
    </header>
  )
}
