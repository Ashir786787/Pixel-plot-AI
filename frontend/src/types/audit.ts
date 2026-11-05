export type Severity = 'Critical' | 'High' | 'Medium' | 'Low'

export type CategoryId =
  | 'visual-hierarchy'
  | 'spacing-alignment'
  | 'typography-readability'
  | 'consistency'
  | 'accessibility'
  | 'usability-conversion'

export type AuditStatus = 'completed' | 'processing' | 'failed'
export type InputType = 'screenshot' | 'url'

export interface Category {
  id: CategoryId
  label: string
  description: string
}

export interface Finding {
  id: string
  title: string
  category: CategoryId
  severity: Severity
  evidence: string
  impact: number
  confidence: number
  reach: number
  recommendation: string
  implementation?: string
  coordinates?: { x: number; y: number; width: number; height: number }
  limitations?: string
  priority?: number
}

export interface CategoryScore {
  category: CategoryId
  label?: string
  score: number
  findingCount: number
}

export interface AuditSummary {
  id: string
  name: string
  createdAt: string
  inputType: InputType
  status: AuditStatus
  score: number
  findingCount: number
  criticalCount: number
}

export interface AuditReport extends AuditSummary {
  summary?: string
  sourceLabel: string
  viewport: string
  imageUrl: string
  provider: string
  promptVersion: string
  categoryScores: CategoryScore[]
  findings: Finding[]
}

export const CATEGORIES: Category[] = [
  {
    id: 'visual-hierarchy',
    label: 'Visual Hierarchy',
    description: 'Focal order, emphasis and scan path.',
  },
  {
    id: 'spacing-alignment',
    label: 'Spacing & Alignment',
    description: 'Margins, padding, rhythm and grid alignment.',
  },
  {
    id: 'typography-readability',
    label: 'Typography & Readability',
    description: 'Type scale, contrast and line length.',
  },
  {
    id: 'consistency',
    label: 'Consistency',
    description: 'Repeated patterns, tokens and component behavior.',
  },
  {
    id: 'accessibility',
    label: 'Visible Accessibility',
    description: 'Observable contrast and target-size concerns.',
  },
  {
    id: 'usability-conversion',
    label: 'Usability & Conversion',
    description: 'Clarity of primary actions and calls to action.',
  },
]

export const SEVERITY_ORDER: Severity[] = ['Critical', 'High', 'Medium', 'Low']

export function priorityScore(finding: Finding): number {
  if (typeof finding.priority === 'number') return finding.priority
  return Math.round((finding.impact * finding.confidence * finding.reach) / 125 * 100)
}
