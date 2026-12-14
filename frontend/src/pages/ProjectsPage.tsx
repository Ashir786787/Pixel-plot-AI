import { Link } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import {
  IconArrowRight,
  IconCheck,
  IconClock,
  IconFileText,
  IconFolder,
  IconPlus,
} from '@/components/ui/icons'

const plannedCapabilities = [
  'Create, rename and archive projects that group related analyses.',
  'Store a target website URL and project metadata with each workspace.',
  'Compare analyses over time inside one project.',
  'Per-user ownership and access control for shared workspaces.',
]

const availableToday = [
  'Each analysis is stored as an individual record in the local SQLite database.',
  'Every analysis keeps its findings, review state and optional enrichments.',
  'Completed analyses can be reopened or exported as a PDF from Reports.',
]

export function ProjectsPage() {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <Card className="page-panel">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-500">
                <IconFolder className="text-lg" />
              </span>
              Project workspaces
              <Badge tone="warning">Not available yet</Badge>
            </span>
          }
          subtitle="Group analyses by website, client or release"
        />
        <CardBody className="space-y-5">
          <p className="max-w-3xl text-sm leading-relaxed text-ink-soft">
            This build has no project entity. Analyses are stored individually, so there is no
            project name, archive, comparison history or ownership model to show here yet. Nothing
            on this page is simulated.
          </p>

          <Alert tone="warning" title="Projects arrive with the analysis intake stage">
            Creating a project needs a real backend record and ownership rules first. Until then,
            use Analysis history to open any stored analysis and Reports to export a completed one.
          </Alert>

          <div className="flex flex-wrap gap-2">
            <Link to="/new">
              <Button icon={<IconPlus />}>New analysis</Button>
            </Link>
            <Link to="/history">
              <Button variant="secondary" icon={<IconClock />}>
                Open analysis history
              </Button>
            </Link>
            <Link to="/reports">
              <Button variant="ghost" icon={<IconFileText />}>
                View reports
              </Button>
            </Link>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Available today" subtitle="What the current storage model supports" />
          <CardBody>
            <ul className="space-y-3">
              {availableToday.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-ink-soft">
                  <IconCheck aria-hidden="true" className="mt-0.5 shrink-0 text-low" />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Planned capabilities"
            subtitle="Not implemented in this build — listed for transparency"
          />
          <CardBody>
            <ul className="space-y-3">
              {plannedCapabilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-ink-soft">
                  <IconArrowRight
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-ink-faint"
                  />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
