import type { AuditReport, AuditSummary } from '@/types/audit'
import { MOCK_AUDITS, MOCK_REPORT } from './mockData'

const NETWORK_DELAY = 350

function delay<T>(value: T, ms = NETWORK_DELAY): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

export async function getAudits(): Promise<AuditSummary[]> {
  return delay(MOCK_AUDITS)
}

export async function getAudit(id: string): Promise<AuditReport> {
  return delay({ ...MOCK_REPORT, id })
}

export async function getDashboardSummary() {
  const audits = await getAudits()
  return delay({
    totalAudits: audits.length,
    averageScore: 74,
    openFindings: audits.reduce((sum, audit) => sum + audit.findingCount, 0),
    criticalFindings: audits.reduce((sum, audit) => sum + audit.criticalCount, 0),
  })
}

export async function deleteAudit(_id: string): Promise<void> {
  await delay(undefined)
}
