import { CATEGORIES, type CategoryId, type Severity } from '@/types/audit'

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diff = Math.max(0, now - then)
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes || 1}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return formatDate(iso)
}

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((category) => category.id === id)?.label ?? id
}

export function formatScore(score: number): string {
  return `${Math.round(score)}`
}

export function scoreTone(score: number): 'good' | 'fair' | 'poor' {
  if (score >= 80) return 'good'
  if (score >= 60) return 'fair'
  return 'poor'
}

export const severityStyles: Record<
  Severity,
  { badge: string; dot: string; text: string; bar: string }
> = {
  Critical: {
    badge: 'bg-critical-soft text-critical',
    dot: 'bg-critical',
    text: 'text-critical',
    bar: 'bg-critical',
  },
  High: {
    badge: 'bg-high-soft text-high',
    dot: 'bg-high',
    text: 'text-high',
    bar: 'bg-high',
  },
  Medium: {
    badge: 'bg-medium-soft text-medium',
    dot: 'bg-medium',
    text: 'text-medium',
    bar: 'bg-medium',
  },
  Low: {
    badge: 'bg-low-soft text-low',
    dot: 'bg-low',
    text: 'text-low',
    bar: 'bg-low',
  },
}
