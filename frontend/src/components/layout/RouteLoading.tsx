import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'

/**
 * Route-level loading state. It mirrors the common page rhythm so the content
 * does not jump when the lazy route resolves.
 */
export function RouteLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading page…</span>
      <Card className="space-y-4 p-6 lg:p-8">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-2/3 max-w-md" />
        <Skeleton className="h-3 w-full max-w-lg" />
        <div className="flex gap-3 pt-2">
          <Skeleton className="h-10 w-36 rounded-control" />
          <Skeleton className="h-10 w-28 rounded-control" />
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} className="space-y-3 p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-14" />
          </Card>
        ))}
      </div>
      <Card className="space-y-3 p-5">
        <Skeleton className="h-4 w-40" />
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-14 w-full rounded-control" />
        ))}
      </Card>
    </div>
  )
}
