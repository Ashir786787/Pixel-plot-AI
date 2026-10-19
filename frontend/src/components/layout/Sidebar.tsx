import { NavLink } from 'react-router-dom'
import {
  IconClock,
  IconGrid,
  IconPlus,
  IconSettings,
  IconSparkles,
} from '@/components/ui/icons'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'

const navItems = [
  { to: '/', label: 'Dashboard', icon: IconGrid, end: true },
  { to: '/new', label: 'New Audit', icon: IconPlus },
  { to: '/history', label: 'Audit History', icon: IconClock },
  { to: '/settings', label: 'Settings', icon: IconSettings },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {open ? (
        <button
          className="fixed inset-0 z-30 bg-navy/40 lg:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'focus-ring flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-navy-400 hover:bg-white/5 hover:text-white',
                )
              }
            >
              <Icon className="text-[18px]" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="rounded-lg bg-white/5 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <IconSparkles className="text-brand-500" />
              MVP preview
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-navy-400">
              Interface is running on sample audit data. Vision model connection comes next.
            </p>
          </div>
        </div>
      </aside>
    </>
  )
}
