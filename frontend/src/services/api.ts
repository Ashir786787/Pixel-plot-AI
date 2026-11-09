import type {
  AuditReport,
  AuditSummary,
  CodeSuggestion,
  Finding,
  RedesignSpec,
  ReviewStatus,
} from '@/types/audit'

// Default to same-origin requests. The Vite dev and preview servers proxy
// `/api` to the FastAPI backend, which avoids CORS and hostname mismatches.
// Set VITE_API_BASE_URL when the frontend is served from a different origin.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

const DEFAULT_TIMEOUT_MS = 120_000
const NETWORK_RETRY_DELAY_MS = 800

function unreachableMessage(): string {
  const target = API_BASE_URL ? ` at ${API_BASE_URL}` : ' on port 8000'
  return `Could not reach the PixelPilot backend${target}. Start it with "npm run dev" from the repository root, then try again.`
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface DashboardSummary {
  totalAudits: number
  averageScore: number
  openFindings: number
  criticalFindings: number
}

export interface HealthStatus {
  status: string
  service: string
  version: string
  environment: string
  visionProvider: string
  visionModel: string
  visionReady: boolean
  urlCaptureEnabled: boolean
  urlCaptureReady: boolean
  accessibilityEnabled: boolean
  accessibilityReady: boolean
  pdfReady: boolean
}

async function buildError(response: Response): Promise<ApiError> {
  let detail = `Request failed with status ${response.status}.`
  let parsed = false
  try {
    const body = (await response.json()) as {
      detail?: string | { msg?: string }[]
    }
    parsed = true
    if (typeof body.detail === 'string') {
      detail = body.detail
    } else if (Array.isArray(body.detail)) {
      const messages = body.detail
        .map((item) => (typeof item?.msg === 'string' ? item.msg : ''))
        .filter(Boolean)
      if (messages.length > 0) detail = messages.join(' ')
    }
  } catch {
    // Keep the generic message when the response has no JSON body.
  }

  // The Vite proxy answers with a plain 500 when it cannot reach the API.
  if (!parsed && !API_BASE_URL && response.status === 500) {
    detail = unreachableMessage()
  }

  return new ApiError(response.status, detail)
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  // GET requests are safe to retry once, which covers the short window where
  // the UI is ready before the API finishes starting.
  const attempts = method === 'GET' ? 2 : 1

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      if (attempt + 1 < attempts) {
        await new Promise((resolve) => setTimeout(resolve, NETWORK_RETRY_DELAY_MS))
        continue
      }
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new ApiError(
        0,
        timedOut
          ? 'The request took too long. The model may be busy; try again.'
          : unreachableMessage(),
      )
    }

    if (!response.ok) {
      throw await buildError(response)
    }
    if (response.status === 204) {
      return undefined as T
    }
    return (await response.json()) as T
  }

  throw new ApiError(0, unreachableMessage())
}

export function resolveAssetUrl(url: string): string {
  if (!url) return ''
  if (/^(https?:|data:|blob:)/.test(url)) return url
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

export async function getHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/api/health', {}, 10_000)
}

export async function getAudits(): Promise<AuditSummary[]> {
  return request<AuditSummary[]>('/api/audits')
}

export async function getAudit(id: string): Promise<AuditReport> {
  return request<AuditReport>(`/api/audits/${encodeURIComponent(id)}`)
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return request<DashboardSummary>('/api/audits/summary')
}

export async function uploadAudit(file: File, viewport: string): Promise<AuditReport> {
  const body = new FormData()
  body.append('file', file)
  body.append('viewport', viewport)
  return request<AuditReport>(
    '/api/audits/upload',
    {
      method: 'POST',
      body,
    },
    150_000,
  )
}

export async function captureAudit(url: string, viewport: string): Promise<AuditReport> {
  return request<AuditReport>(
    '/api/audits/url',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, viewport }),
    },
    180_000,
  )
}

export async function deleteAudit(id: string): Promise<void> {
  await request<void>(`/api/audits/${encodeURIComponent(id)}`, { method: 'DELETE' }, 15_000)
}

export async function generateRedesign(id: string): Promise<RedesignSpec> {
  return request<RedesignSpec>(
    `/api/audits/${encodeURIComponent(id)}/redesign`,
    { method: 'POST' },
    180_000,
  )
}

export async function generateCodeSuggestion(
  auditId: string,
  findingId: string,
): Promise<CodeSuggestion> {
  return request<CodeSuggestion>(
    `/api/audits/${encodeURIComponent(auditId)}/findings/${encodeURIComponent(findingId)}/code`,
    { method: 'POST' },
    180_000,
  )
}

export async function updateFindingReview(
  findingId: string,
  status: ReviewStatus,
  note?: string,
): Promise<Finding> {
  return request<Finding>(
    `/api/findings/${encodeURIComponent(findingId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(note === undefined ? { status } : { status, note }),
    },
    15_000,
  )
}

export async function downloadAuditPdf(id: string): Promise<void> {
  let response: Response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/audits/${encodeURIComponent(id)}/export`,
      { signal: AbortSignal.timeout(120_000) },
    )
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    throw new ApiError(
      0,
      timedOut
        ? 'The PDF export took too long. Try again.'
        : 'Could not reach the PixelPilot backend to download the PDF.',
    )
  }

  if (!response.ok) {
    throw await buildError(response)
  }

  const disposition = response.headers.get('content-disposition') ?? ''
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1]
  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename ?? `pixelpilot-${id}.pdf`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(objectUrl)
}
