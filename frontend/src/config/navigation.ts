import type { ComponentType, SVGProps } from 'react'
import { MODULE_STATUS_LABELS, getModuleByPath, modules } from '@/config/modules'
import {
  IconClock,
  IconCompare,
  IconFileText,
  IconFolder,
  IconGrid,
  IconPlus,
  IconSettings,
  IconUsers,
} from '@/components/ui/icons'

export interface NavItem {
  label: string
  to: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  end?: boolean
  /** Short, truthful availability note for unfinished modules. */
  status?: string
  /** Only rendered for workspace admins. */
  adminOnly?: boolean
}

export interface NavGroup {
  id: string
  label: string
  items: NavItem[]
}

const auditModules = modules.filter((module) =>
  ['visual', 'ux', 'accessibility', 'responsive', 'performance'].includes(module.id),
)
const intelligenceModules = modules.filter((module) =>
  ['recommendations', 'competitors', 'design-lab'].includes(module.id),
)

function moduleItem(moduleId: string): NavItem {
  const module = modules.find((entry) => entry.id === moduleId)
  if (!module) throw new Error(`Unknown module: ${moduleId}`)
  return {
    label: module.label,
    to: module.path,
    icon: module.icon,
    status: module.status === 'available' ? undefined : MODULE_STATUS_LABELS[module.status],
  }
}

export const navigation: NavGroup[] = [
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      { label: 'Overview', to: '/', icon: IconGrid, end: true },
      { label: 'New analysis', to: '/new', icon: IconPlus },
      { label: 'My projects', to: '/projects', icon: IconFolder },
      { label: 'Analysis history', to: '/history', icon: IconClock },
      { label: 'Compare analyses', to: '/compare', icon: IconCompare },
    ],
  },
  {
    id: 'audits',
    label: 'Audits',
    items: auditModules.map((module) => moduleItem(module.id)),
  },
  {
    id: 'intelligence',
    label: 'Intelligence',
    items: intelligenceModules.map((module) => moduleItem(module.id)),
  },
  {
    id: 'output',
    label: 'Output',
    items: [
      { label: 'Reports', to: '/reports', icon: IconFileText },
      { label: 'User management', to: '/admin/users', icon: IconUsers, adminOnly: true },
      { label: 'Settings', to: '/settings', icon: IconSettings },
    ],
  },
]

export interface RouteMeta {
  title: string
  subtitle: string
}

const staticRouteMeta: Record<string, RouteMeta> = {
  '/': { title: 'Overview', subtitle: 'Your workspace at a glance' },
  '/new': { title: 'New analysis', subtitle: 'Submit a screenshot or a public URL' },
  '/projects': { title: 'My projects', subtitle: 'Project workspaces and grouping' },
  '/history': { title: 'Analysis history', subtitle: 'Browse and reopen previous reviews' },
  '/compare': { title: 'Compare analyses', subtitle: 'Track changes between completed reviews' },
  '/modules/competitors': {
    title: 'Competitor analysis',
    subtitle: 'Compare your page with a public competitor page',
  },
  '/modules/design-lab': {
    title: 'Design lab',
    subtitle: 'Generate a redesign specification from a completed analysis',
  },
  '/reports': { title: 'Reports', subtitle: 'Completed analyses and PDF exports' },
  '/admin/users': {
    title: 'User management',
    subtitle: 'Create, reset, and remove workspace accounts',
  },
  '/settings': { title: 'Settings', subtitle: 'Account, privacy and workspace information' },
  '/design-system': { title: 'Design system', subtitle: 'Tokens, components and interaction states' },
}

export function getRouteMeta(pathname: string): RouteMeta {
  const exact = staticRouteMeta[pathname]
  if (exact) return exact

  if (pathname.startsWith('/audits/')) {
    return { title: 'Analysis report', subtitle: 'Evidence-linked findings' }
  }

  const module = getModuleByPath(pathname)
  if (module) {
    return { title: module.label, subtitle: 'Module availability and next steps' }
  }

  return { title: 'Page not found', subtitle: 'This address is not part of the workspace' }
}
