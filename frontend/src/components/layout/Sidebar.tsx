import { NavLink } from 'react-router-dom'
import { useAuth } from '@/components/auth/auth-context'
import { IconClose, IconSparkles } from '@/components/ui/icons'
import { navigation, type NavItem } from '@/config/navigation'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'

const statusShortLabels: Record<string, string> = {
  'Inside reports': 'In report',
  'Partial support': 'Partial',
  'Not available yet': 'Soon',
}

interface SidebarProps {
  open: boolean
  collapsed: boolean
  onClose: () => void
}

export function Sidebar({ open, collapsed, onClose }: SidebarProps) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  return (
    <>
      {open ? (
        <button
          className="fixed inset-0 z-30 bg-canvas/70 backdrop-blur-sm lg:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      ) : null}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-panel transition-[translate,visibility,width] duration-200 ease-standard lg:visible lg:translate-x-0',
          open ? 'visible translate-x-0' : 'invisible -translate-x-full',
          collapsed ? 'lg:w-20' : 'lg:w-64',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center justify-between border-b border-line',
            collapsed ? 'px-5 lg:justify-center lg:px-0' : 'px-5',
          )}
        >
          <span className="lg:hidden">
            <Logo />
          </span>
          <span className="hidden lg:block">
            <Logo compact={collapsed} />
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="focus-ring flex h-11 w-11 items-center justify-center rounded-control border border-line bg-surface/60 text-ink-soft transition-colors hover:bg-surface hover:text-ink lg:hidden"
          >
            <IconClose className="text-lg" />
          </button>
        </div>

        <nav aria-label="Workspace modules" className="flex-1 overflow-y-auto px-3 py-4">
          {navigation.map((group) => (
            <div key={group.id} className="pb-5 last:pb-0">
              <p
                className={cn(
                  'px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint',
                  collapsed && 'lg:sr-only',
                )}
              >
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items
                  .filter((item) => !item.adminOnly || isAdmin)
                  .map((item) => (
                    <li key={item.to}>
                      <SidebarLink item={item} collapsed={collapsed} onNavigate={onClose} />
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className={cn('shrink-0 border-t border-line p-3', collapsed && 'lg:hidden')}>
          <div className="rounded-control border border-line bg-surface/60 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-50 text-brand-500">
                <IconSparkles aria-hidden="true" />
              </span>
              Local workspace
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] leading-relaxed text-ink-soft">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-[10px] font-semibold text-brand-200">
                {(user?.displayName || 'PP')
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {user ? `${user.displayName} · ${isAdmin ? 'Admin' : 'Member'}` : 'Local workspace'}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

function SidebarLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate: () => void
}) {
  const Icon = item.icon
  const statusLabel = item.status ? statusShortLabels[item.status] ?? item.status : undefined

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? `${item.label}${item.status ? ` — ${item.status}` : ''}` : undefined}
      aria-label={item.status ? `${item.label} (${item.status})` : undefined}
      className={({ isActive }) =>
        cn(
          'focus-ring group relative flex min-h-10 w-full items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors duration-200 ease-standard',
          collapsed && 'lg:justify-center lg:gap-0 lg:px-0',
          isActive
            ? 'bg-brand-50 text-ink ring-1 ring-inset ring-brand-500/25 shadow-[inset_0_1px_0_rgba(196,181,253,0.12)]'
            : 'text-ink-soft hover:bg-surface hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span
              aria-hidden="true"
              className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-brand-500"
            />
          ) : null}
          <Icon
            aria-hidden="true"
            className={cn(
              'shrink-0 text-[18px] transition-colors',
              isActive ? 'text-brand-500' : 'text-ink-faint group-hover:text-ink-soft',
            )}
          />
          <span className={cn('min-w-0 flex-1 truncate', collapsed && 'lg:sr-only')}>
            {item.label}
          </span>
          {statusLabel ? (
            <span
              aria-hidden="true"
              className={cn(
                'shrink-0 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-faint',
                collapsed && 'lg:hidden',
              )}
            >
              {statusLabel}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  )
}
