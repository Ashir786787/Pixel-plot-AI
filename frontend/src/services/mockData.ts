import type { AuditReport, AuditSummary, Finding } from '@/types/audit'

export const MOCK_FINDINGS: Finding[] = [
  {
    id: 'fnd-01',
    title: 'Primary call-to-action does not stand out above the fold',
    category: 'visual-hierarchy',
    severity: 'Critical',
    evidence:
      'The "Start free trial" button uses the same weight and near-identical color as the surrounding secondary links, so it reads as one of several equal options.',
    impact: 5,
    confidence: 5,
    reach: 5,
    recommendation:
      'Give the primary action a filled brand-blue button with larger vertical padding and isolate it with at least 24px of surrounding whitespace. Demote secondary actions to text links.',
    implementation:
      'Button { background: var(--color-brand); color: #fff; padding: 14px 24px; font-weight: 600; }',
    coordinates: { x: 0.41, y: 0.58, width: 0.18, height: 0.06 },
    limitations: 'Measured from a single viewport; hover and focus states need browser testing.',
  },
  {
    id: 'fnd-02',
    title: 'Inconsistent card padding across the feature grid',
    category: 'spacing-alignment',
    severity: 'High',
    evidence:
      'Three feature cards use visibly different left padding, and the rightmost card extends past the header alignment guide.',
    impact: 4,
    confidence: 4,
    reach: 4,
    recommendation:
      'Adopt a single 24px card padding token and align the grid to the same container gutter used by the header.',
    implementation: '.feature-card { padding: 24px; }',
    coordinates: { x: 0.08, y: 0.62, width: 0.84, height: 0.24 },
    limitations: 'Exact pixel offsets require DOM measurement.',
  },
  {
    id: 'fnd-03',
    title: 'Body copy line length exceeds comfortable reading width',
    category: 'typography-readability',
    severity: 'Medium',
    evidence:
      'Paragraph text spans nearly the full 1280px container, producing lines well beyond 90 characters.',
    impact: 3,
    confidence: 4,
    reach: 4,
    recommendation:
      'Constrain paragraph blocks to a max-width of roughly 65-75 characters (about 640-720px) and keep font size at 16px minimum.',
    implementation: 'p, .prose { max-width: 68ch; }',
    limitations: 'Character count estimated visually.',
  },
  {
    id: 'fnd-04',
    title: 'Two different button styles used for the same action type',
    category: 'consistency',
    severity: 'Medium',
    evidence:
      'The header and the pricing section both offer account creation, but one uses a rounded outline button and the other a square filled button.',
    impact: 3,
    confidence: 5,
    reach: 3,
    recommendation:
      'Define one primary button component and reuse it everywhere; reserve outline style for genuinely secondary actions.',
    limitations: 'Interaction and disabled states not verifiable from the screenshot.',
  },
  {
    id: 'fnd-05',
    title: 'Muted grey label text likely falls below contrast guidance',
    category: 'accessibility',
    severity: 'High',
    evidence:
      'Form helper labels and footer text appear as light grey on a white background, visually low-contrast.',
    impact: 4,
    confidence: 3,
    reach: 4,
    recommendation:
      'Raise helper text to at least #64748B or darker to approach a 4.5:1 contrast ratio, and verify with a contrast checker.',
    implementation: '.helper { color: #4a5568; }',
    limitations:
      'Contrast ratio cannot be confirmed from a screenshot; confirm with a browser contrast audit.',
  },
  {
    id: 'fnd-06',
    title: 'Navigation groups six unrelated links without visual separation',
    category: 'usability-conversion',
    severity: 'Medium',
    evidence:
      'Product, pricing, docs, blog, careers and login are presented as one undifferentiated row.',
    impact: 3,
    confidence: 4,
    reach: 4,
    recommendation:
      'Group marketing links separately from account actions and add a divider or spacing so users can parse the menu quickly.',
    limitations: 'Menu behaviour on smaller viewports needs testing.',
  },
  {
    id: 'fnd-07',
    title: 'Form field labels are only conveyed through color change',
    category: 'accessibility',
    severity: 'Low',
    evidence:
      'The active form field is indicated only by a blue border color with no additional non-color cue.',
    impact: 2,
    confidence: 3,
    reach: 3,
    recommendation:
      'Add a thicker border or an icon in addition to color so the state is not conveyed by color alone.',
    limitations: 'Screen-reader semantics require DOM inspection.',
  },
]

export const MOCK_REPORT: AuditReport = {
  id: 'aud-1042',
  name: 'SaaS landing page - checkout hero',
  createdAt: '2026-10-14T09:24:00.000Z',
  inputType: 'screenshot',
  status: 'completed',
  score: 68,
  findingCount: 7,
  criticalCount: 1,
  sourceLabel: 'landing-checkout.png',
  viewport: '1440 x 900',
  imageUrl: '',
  provider: 'Groq vision (mock)',
  promptVersion: 'audit-prompt-v1',
  categoryScores: [
    { category: 'visual-hierarchy', score: 52, findingCount: 1 },
    { category: 'spacing-alignment', score: 61, findingCount: 1 },
    { category: 'typography-readability', score: 74, findingCount: 1 },
    { category: 'consistency', score: 70, findingCount: 1 },
    { category: 'accessibility', score: 66, findingCount: 2 },
    { category: 'usability-conversion', score: 71, findingCount: 1 },
  ],
  findings: MOCK_FINDINGS,
}

export const MOCK_AUDITS: AuditSummary[] = [
  {
    id: 'aud-1042',
    name: 'SaaS landing page - checkout hero',
    createdAt: '2026-10-14T09:24:00.000Z',
    inputType: 'screenshot',
    status: 'completed',
    score: 68,
    findingCount: 7,
    criticalCount: 1,
  },
  {
    id: 'aud-1041',
    name: 'E-commerce product detail page',
    createdAt: '2026-10-12T15:02:00.000Z',
    inputType: 'url',
    status: 'completed',
    score: 74,
    findingCount: 5,
    criticalCount: 0,
  },
  {
    id: 'aud-1040',
    name: 'Analytics dashboard - overview tab',
    createdAt: '2026-10-11T11:47:00.000Z',
    inputType: 'screenshot',
    status: 'completed',
    score: 81,
    findingCount: 4,
    criticalCount: 0,
  },
  {
    id: 'aud-1039',
    name: 'Portfolio about section',
    createdAt: '2026-10-09T18:13:00.000Z',
    inputType: 'screenshot',
    status: 'failed',
    score: 0,
    findingCount: 0,
    criticalCount: 0,
  },
]

export const MOCK_SUMMARY = {
  totalAudits: MOCK_AUDITS.length,
  averageScore: 74,
  openFindings: MOCK_AUDITS.reduce((sum, audit) => sum + audit.findingCount, 0),
  criticalFindings: MOCK_AUDITS.reduce((sum, audit) => sum + audit.criticalCount, 0),
}
