import type { ComponentType, SVGProps } from 'react'
import {
  IconDevice,
  IconEye,
  IconFlask,
  IconGauge,
  IconLayers,
  IconShield,
  IconSparkles,
  IconTarget,
} from '@/components/ui/icons'

/**
 * Availability of a module as a standalone workspace.
 *
 * - `available`: a working workspace exists for this capability.
 * - `report-only`: the capability exists inside an analysis report, but there is
 *   no dedicated module screen yet.
 * - `partial`: some of the capability exists and its limits are user-visible.
 * - `planned`: no working capability exists in this build.
 */
export type ModuleStatus = 'available' | 'report-only' | 'partial' | 'planned'

export interface ModuleDefinition {
  id: string
  label: string
  path: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  status: ModuleStatus
  summary: string
  availableToday: string
  dependency: string
  stage: string
}

export const MODULE_STATUS_LABELS: Record<ModuleStatus, string> = {
  available: 'Available',
  'report-only': 'Inside reports',
  partial: 'Partial support',
  planned: 'Not available yet',
}

export const modules: ModuleDefinition[] = [
  {
    id: 'visual',
    label: 'Visual analysis',
    path: '/modules/visual',
    icon: IconEye,
    status: 'report-only',
    summary:
      'A dedicated workspace for typography, spacing, alignment, hierarchy and component consistency.',
    availableToday:
      'Visual hierarchy, spacing and typography findings already appear inside every completed analysis report, with evidence, severity, confidence and recommendations.',
    dependency:
      'The dedicated workspace will organise the existing validated findings instead of running a second analysis model.',
    stage: 'Planned for the Stage 6 report expansion.',
  },
  {
    id: 'ux',
    label: 'UX analysis',
    path: '/modules/ux',
    icon: IconLayers,
    status: 'report-only',
    summary: 'Navigation clarity, CTA visibility, form affordances and content structure.',
    availableToday:
      'Usability and conversion findings are included in each analysis report under the Usability & Conversion category.',
    dependency:
      'Grouping findings by module needs the intake scope controls from Stage 3 and the report grouping from Stage 6.',
    stage: 'Planned for Stage 6.',
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    path: '/modules/accessibility',
    icon: IconShield,
    status: 'partial',
    summary: 'Automated WCAG A/AA rule checks for public pages, with affected elements and remediation.',
    availableToday:
      'Public URL analyses run the bundled axe-core 4.10.2 engine and show the violations in the report accessibility panel. Screenshot-only analyses cannot run DOM checks and say so.',
    dependency:
      'The current checks cover automated rules only. Keyboard and screen-reader testing still require a human review.',
    stage: 'Engine coverage expands in Stage 5.',
  },
  {
    id: 'responsive',
    label: 'Responsive testing',
    path: '/modules/responsive',
    icon: IconDevice,
    status: 'planned',
    summary: 'Multiple viewport captures with overflow, clipping and breakpoint findings.',
    availableToday:
      'A single capture uses the desktop, tablet or mobile viewport preset chosen in the analysis form. There is no cross-viewport comparison in this build.',
    dependency:
      'Multi-viewport capture needs the capture worker from Stage 4; the comparison view follows in Stage 6.',
    stage: 'Planned for Stage 4.',
  },
  {
    id: 'performance',
    label: 'Performance',
    path: '/modules/performance',
    icon: IconGauge,
    status: 'planned',
    summary: 'Real lab performance measurements and Core Web Vitals evidence.',
    availableToday:
      'No performance metrics are collected in this build. The interface shows no performance score rather than an estimate.',
    dependency:
      'Reliable metrics require a capture worker that records real browser measurements and reports its tool versions.',
    stage: 'Planned for Stage 5.',
  },
  {
    id: 'recommendations',
    label: 'AI recommendations',
    path: '/modules/recommendations',
    icon: IconSparkles,
    status: 'report-only',
    summary: 'A prioritised action plan across all findings in an analysis.',
    availableToday:
      'Every finding already carries a recommendation, a heuristic priority score and an optional code suggestion that is shown for review only.',
    dependency:
      'A cross-analysis action plan needs the prioritisation and effort model from Stage 7.',
    stage: 'Planned for Stage 7.',
  },
  {
    id: 'competitors',
    label: 'Competitor analysis',
    path: '/modules/competitors',
    icon: IconTarget,
    status: 'available',
    summary: "Compare your page with a competitor's public page using the same evidence rules.",
    availableToday:
      'Capture a public competitor page, run the standard validated vision review and compare its heuristic scores and findings with one of your completed analyses. The new report is stored in your history.',
    dependency:
      'Only public http/https pages are allowed. Each capture needs an explicit authorization confirmation, private networks are blocked, and both sides must use the same viewport for a fair comparison.',
    stage: 'Available now. The comparison remains heuristic and is not a measured benchmark.',
  },
  {
    id: 'design-lab',
    label: 'Design lab',
    path: '/modules/design-lab',
    icon: IconFlask,
    status: 'available',
    summary: 'Explore model-generated redesign directions for a completed analysis.',
    availableToday:
      'Pick any completed analysis, generate or regenerate a redesign specification, and review tokens, per-area changes, component guidance and implementation steps. The specification is stored with the analysis and clearly labelled as model-generated content.',
    dependency:
      'Generated CSS is shown for review and is never executed. The output is AI guidance, not a measured design result, and it does not prove that a finding is fixed.',
    stage: 'Available now. Generated content remains untrusted until a person reviews it.',
  },
]

export function getModule(moduleId: string | undefined): ModuleDefinition | undefined {
  if (!moduleId) return undefined
  return modules.find((module) => module.id === moduleId)
}

export function getModuleByPath(pathname: string): ModuleDefinition | undefined {
  return modules.find((module) => module.path === pathname)
}
