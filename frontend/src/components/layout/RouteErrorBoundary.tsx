import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { IconAlert } from '@/components/ui/icons'

interface RouteErrorBoundaryProps {
  children: ReactNode
}

interface RouteErrorBoundaryState {
  error: Error | null
}

/**
 * Catches render failures in a single route so the shell, navigation and a
 * recovery path stay usable. The boundary is keyed by pathname in AppShell, so
 * navigating elsewhere resets it automatically.
 */
export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the console entry for local debugging. No report is sent anywhere.
    console.error('Route render failed', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <Card className="mx-auto max-w-xl p-6 text-center" role="alert">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-critical-soft text-critical">
          <IconAlert className="text-xl" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-ink">This page could not be displayed</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          An unexpected error interrupted rendering. Your stored analyses are unchanged. Reload the
          page or return to the overview to continue.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button onClick={() => window.location.reload()}>Reload page</Button>
          <Link to="/">
            <Button variant="secondary">Back to overview</Button>
          </Link>
        </div>
      </Card>
    )
  }
}
