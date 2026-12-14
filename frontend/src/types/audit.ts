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
export type ReviewStatus = 'open' | 'acknowledged' | 'resolved' | 'ignored'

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
  reviewStatus?: ReviewStatus
  reviewNote?: string
  reviewedAt?: string
}

export interface CategoryScore {
  category: CategoryId
  label?: string
  score: number
  findingCount: number
}

export interface AccessibilityNode {
  target: string
  html: string
  summary?: string
}

export interface AccessibilityViolation {
  id: string
  impact: 'critical' | 'serious' | 'moderate' | 'minor'
  help: string
  description: string
  helpUrl: string
  wcag: string[]
  nodeCount: number
  nodes: AccessibilityNode[]
}

export interface AccessibilityAudit {
  engine: string
  status: 'complete' | 'unavailable' | string
  score?: number
  violationCount: number
  nodeCount: number
  criticalCount: number
  seriousCount: number
  moderateCount: number
  minorCount: number
  violations: AccessibilityViolation[]
  error?: string
}

export interface RedesignToken {
  name: string
  value: string
  usage: string
}

export interface RedesignChange {
  area: string
  issue: string
  change: string
  css?: string | null
}

export interface RedesignSpec {
  concept: string
  rationale: string
  tokens: RedesignToken[]
  changes: RedesignChange[]
  componentNotes: string[]
  steps: string[]
  generatedAt: string
  provider: string
  model: string
}

export interface CodeSuggestion {
  findingId: string
  summary: string
  css?: string | null
  react?: string | null
  notes: string[]
  generatedAt: string
  provider: string
  model: string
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
  accessibility?: AccessibilityAudit | null
  redesign?: RedesignSpec | null
  codeSuggestions?: CodeSuggestion[]
}

export interface ComparisonEnd {
  id: string
  name: string
  createdAt: string
  status: AuditStatus
  score: number
  findingCount: number
  criticalCount: number
}

export interface CategoryDelta {
  category: CategoryId
  label: string
  baseScore: number
  targetScore: number
  delta: number
  baseFindingCount: number
  targetFindingCount: number
}

export interface ComparisonFinding {
  title: string
  category: CategoryId
  severity: Severity
  priority: number
  reviewStatus: ReviewStatus
}

export interface AuditComparison {
  base: ComparisonEnd
  target: ComparisonEnd
  scoreDelta: number
  findingDelta: number
  criticalDelta: number
  persistentCount: number
  addedFindings: ComparisonFinding[]
  resolvedFindings: ComparisonFinding[]
  categoryDeltas: CategoryDelta[]
  comparable: boolean
  notes: string[]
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
