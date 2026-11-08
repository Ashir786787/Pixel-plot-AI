# PixelPilot AI - API contract

This document describes the HTTP API implemented by `backend/app/api/routes/`.
It matches the running code, not an aspirational design. The interactive OpenAPI
documentation is available at `http://localhost:8000/docs` when the backend runs.

## 1. Conventions

- **Base URL:** `http://localhost:8000` in development.
- **Prefix:** every route below lives under `/api`.
- **Content type:** JSON uses `application/json`; uploads use
  `multipart/form-data`; PDF export returns `application/pdf`.
- **Field casing:** all JSON request and response bodies are **camelCase**.
  Pydantic models inherit `ApiModel` (`alias_generator=to_camel`,
  `populate_by_name=True`), so snake_case keys are also accepted on input.
- **IDs:** audits, findings, and screenshots use server-generated UUIDs.
- **Timestamps:** ISO-8601 UTC strings, for example `2026-11-08T10:15:00+00:00`.
- **Unknown fields:** ignored on input.
- **Null fields:** omitted from responses (`response_model_exclude_none=True`).
- **Errors:** FastAPI's standard shape:

  ```json
  { "detail": "Human-readable, non-sensitive message." }
  ```

  A rate-limited provider call also returns a `Retry-After` header with a
  number of seconds.

## 2. Endpoint summary

| Method | Path | Purpose | Success |
|---|---|---|---|
| `GET` | `/api/health` | Readiness and feature flags. | 200 |
| `POST` | `/api/audits/upload` | Validate a screenshot, run the audit, persist it. | 201 |
| `POST` | `/api/audits/url` | Capture a public page, run the audit, persist it. | 201 |
| `GET` | `/api/audits` | List audit summaries, newest first. | 200 |
| `GET` | `/api/audits/summary` | Dashboard totals. | 200 |
| `GET` | `/api/audits/{audit_id}` | Full report with findings and enrichments. | 200 |
| `DELETE` | `/api/audits/{audit_id}` | Delete the audit and its screenshot. | 204 |
| `POST` | `/api/audits/{audit_id}/redesign` | Generate and persist a redesign specification. | 200 |
| `POST` | `/api/audits/{audit_id}/findings/{finding_id}/code` | Generate and persist a CSS/React suggestion. | 200 |
| `PATCH` | `/api/findings/{finding_id}` | Update review status and note. | 200 |
| `GET` | `/api/audits/{audit_id}/export` | Download a PDF report. | 200 |
| `GET` | `/api/uploads/{filename}` | Read a stored screenshot (read-only static mount). | 200 |

## 3. Enumerations

### `CategoryId`

| Value | Label |
|---|---|
| `visual-hierarchy` | Visual Hierarchy |
| `spacing-alignment` | Spacing & Alignment |
| `typography-readability` | Typography & Readability |
| `consistency` | Consistency |
| `accessibility` | Visible Accessibility |
| `usability-conversion` | Usability & Conversion |

Model output is normalised before validation: aliases such as `"spacing"`,
`"typography"`, `"visual hierarchy"`, and `"conversion"` map to the canonical
value. An unknown category rejects only that finding.

### `Severity`

`Critical`, `High`, `Medium`, `Low` (case-insensitive on input, canonical case
on output). Severity is qualitative and independent of numeric priority.

### `ReviewStatus`

`open`, `acknowledged`, `resolved`, `ignored`. New findings default to `open`.
`resolved` and `ignored` are excluded from dashboard open/critical counts;
`acknowledged` still counts as open work.

### `AuditStatus`

`completed`, `processing`, `failed`. The current synchronous pipeline stores
`completed`; the other values exist for the contract.

### `InputType`

`screenshot` or `url`.

## 4. Health

### `GET /api/health`

No authentication. Returns readiness flags derived from configuration.

```json
{
  "status": "ok",
  "service": "PixelPilot AI",
  "version": "1.0.0",
  "environment": "development",
  "visionProvider": "mock",
  "visionModel": "deterministic-mock-v1",
  "visionReady": true,
  "urlCaptureEnabled": true,
  "urlCaptureReady": true,
  "accessibilityEnabled": true,
  "accessibilityReady": true,
  "pdfReady": true
}
```

| Field | Meaning |
|---|---|
| `visionReady` | Mock is always ready; `groq`/`gemini` need their key. |
| `urlCaptureReady` | Capture enabled and Playwright importable. The Chromium binary is checked at capture time. |
| `accessibilityReady` | Vendored `axe.min.js` exists. |
| `pdfReady` | ReportLab is importable. |

## 5. Create an audit from a screenshot

### `POST /api/audits/upload`

`multipart/form-data`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `file` | binary | yes | PNG or JPEG. |
| `viewport` | string | no | Free-form label, max 80 characters, e.g. `1440 x 900`. |

Validation before the provider call:

- MIME type must be `image/png`, `image/jpeg`, or `image/jpg`.
- Decoded bytes must be a real PNG/JPEG; the extension is not trusted.
- Maximum file size: `MAX_UPLOAD_MB` (default 8 MB).
- Minimum dimensions: 64 x 64.
- Maximum pixels: `MAX_IMAGE_PIXELS` (default 40,000,000).
- EXIF orientation is applied, transparency is flattened onto white, and the
  long edge is resized to `MAX_IMAGE_DIMENSION` (default 2048 px). A dense PNG
  that still exceeds the byte limit is re-encoded as JPEG.

```bash
curl -X POST http://localhost:8000/api/audits/upload ^
  -F "file=@screenshot.png" ^
  -F "viewport=1440 x 900"
```

PowerShell:

```powershell
curl.exe -X POST http://localhost:8000/api/audits/upload `
  -F "file=@screenshot.png" `
  -F "viewport=1440 x 900"
```

Returns `201` with an [`AuditReport`](#9-auditreport).

| Status | Condition |
|---|---|
| 400 | Empty file, tiny image, invalid content. |
| 413 | File or processed image exceeds the size/pixel limit. |
| 415 | Unsupported content type or undecodable image. |
| 502 | Malformed provider output or provider failure. |
| 503 | Missing key, unknown provider, or rate limit (with `Retry-After`). |
| 504 | Provider timeout. |

## 6. Create an audit from a public URL

### `POST /api/audits/url`

JSON body:

| Field | Type | Required | Notes |
|---|---|---|---|
| `url` | string | yes | 8-2048 characters; `http`/`https` only. |
| `viewport` | string | no | Defaults to the captured size, e.g. `1440 x 900`. |

The URL guard runs on the initial navigation, every redirect, and every
subresource request. Only public addresses on `URL_CAPTURE_ALLOWED_PORTS`
(default 80 and 443) are reachable.

```bash
curl -X POST http://localhost:8000/api/audits/url ^
  -H "Content-Type: application/json" ^
  -d "{\"url\":\"https://example.com/pricing\",\"viewport\":\"1440 x 900\"}"
```

Returns `201` with an [`AuditReport`](#9-auditreport), including an
`accessibility` summary when axe-core ran.

| Status | Condition |
|---|---|
| 400 | Invalid, blocked, private, or disallowed-port URL. |
| 502 | Page render or capture failure. |
| 503 | URL capture disabled, Playwright/Chromium unavailable, or provider rate limit. |
| 504 | Page load or provider timeout. |

## 7. Read, list, summarize, delete

### `GET /api/audits`

Query parameter `limit` (integer, 1-500, default 100). Returns an array of
`AuditSummary` objects, newest first:

```json
[
  {
    "id": "6f1c...",
    "name": "pricing-page",
    "createdAt": "2026-11-08T10:15:00+00:00",
    "inputType": "url",
    "status": "completed",
    "score": 68,
    "findingCount": 5,
    "criticalCount": 1
  }
]
```

### `GET /api/audits/summary`

```json
{
  "totalAudits": 12,
  "averageScore": 71,
  "openFindings": 34,
  "criticalFindings": 3
}
```

`openFindings` counts findings whose review status is `open` or
`acknowledged`. `criticalFindings` counts critical findings that are not
`resolved` or `ignored`.

### `GET /api/audits/{audit_id}`

Returns a full `AuditReport`. Unknown id returns `404` with
`{"detail": "Audit not found."}`.

### `DELETE /api/audits/{audit_id}`

Deletes the audit row (findings and code suggestions cascade) and the stored
screenshot. Returns `204` with no body. Unknown id returns `404`.

### `GET /api/uploads/{filename}`

Read-only static mount for stored screenshots. Filenames are server-generated
UUIDs. Used by `imageUrl` in reports.

## 8. Enrichments and export

These endpoints operate on a stored audit and never accept client-supplied
image data.

### `POST /api/audits/{audit_id}/redesign`

No body. Loads the stored screenshot and report, requests a redesign
specification, validates it, persists it on the audit row, and returns a
[`RedesignSpec`](#12-redesignspec).

| Status | Condition |
|---|---|
| 404 | Unknown audit. |
| 409 | The stored screenshot is missing; re-run the audit. |
| 502 / 503 / 504 | Provider failure / configuration or rate limit / timeout. |

### `POST /api/audits/{audit_id}/findings/{finding_id}/code`

No body. Generates one CSS/React suggestion for a finding, upserts it keyed by
`(audit_id, finding_id)`, and returns a
[`CodeSuggestion`](#13-codesuggestion).

| Status | Condition |
|---|---|
| 404 | Unknown audit, or the finding does not belong to the audit. |
| 409 | The stored screenshot is missing. |
| 502 / 503 / 504 | Provider failure / configuration or rate limit / timeout. |

### `GET /api/audits/{audit_id}/export`

Returns `application/pdf` with a `Content-Disposition: attachment` filename
derived from the audit name. The PDF includes the summary, heuristic score,
category breakdown, findings (with review status/note), accessibility summary,
redesign specification, and code suggestions.

| Status | Condition |
|---|---|
| 404 | Unknown audit. |
| 502 | PDF generation failed. |
| 503 | ReportLab is not installed. |

## 9. `AuditReport`

```json
{
  "id": "6f1c...",
  "name": "pricing-page",
  "createdAt": "2026-11-08T10:15:00+00:00",
  "inputType": "url",
  "status": "completed",
  "score": 68,
  "findingCount": 5,
  "criticalCount": 1,
  "summary": "The page is readable but the primary action is weak...",
  "sourceLabel": "https://example.com/pricing",
  "viewport": "1440 x 900",
  "imageUrl": "/api/uploads/9b3e....png",
  "provider": "groq:qwen/qwen3.8-27b",
  "promptVersion": "audit-prompt-v1",
  "categoryScores": [
    { "category": "visual-hierarchy", "label": "Visual Hierarchy", "score": 62, "findingCount": 2 }
  ],
  "findings": [],
  "accessibility": null,
  "redesign": null,
  "codeSuggestions": []
}
```

`AuditSummary` is the same object without the report-level fields: `id`,
`name`, `createdAt`, `inputType`, `status`, `score`, `findingCount`,
`criticalCount`.

## 10. `Finding`

```json
{
  "id": "b21d...",
  "title": "Primary call to action is visually weak",
  "category": "visual-hierarchy",
  "severity": "High",
  "evidence": "The main button uses the same fill as surrounding cards...",
  "impact": 4,
  "confidence": 4,
  "reach": 5,
  "recommendation": "Increase contrast and isolate the primary action...",
  "implementation": "Use a solid brand fill and a 24px exclusion zone.",
  "coordinates": { "x": 0.12, "y": 0.71, "width": 0.24, "height": 0.07 },
  "limitations": "Screenshot cannot prove keyboard focus order.",
  "priority": 64,
  "reviewStatus": "open",
  "reviewNote": null,
  "reviewedAt": null
}
```

| Field | Rule |
|---|---|
| `title` | 3-180 characters. |
| `evidence` | 10-2000 characters; must describe what is visible. |
| `recommendation` | 10-2000 characters; specific and actionable. |
| `impact`, `confidence`, `reach` | Integers 1-5. |
| `coordinates` | Optional normalised box. Invalid or unreliable boxes are dropped, not fatal. |
| `priority` | Server-computed 0-100. |
| `reviewStatus` | One of the four review states. |
| `reviewNote` | Optional, at most 1000 characters. |
| `reviewedAt` | Server-set when review state changes. |

## 11. `CategoryScore`

| Field | Type | Notes |
|---|---|---|
| `category` | `CategoryId` | Canonical category id. |
| `label` | string | Human-readable label. |
| `score` | integer 0-100 | Heuristic category score. |
| `findingCount` | integer | Findings in the category. |

All six categories are always present and averaged equally into the overall
heuristic score.

## 12. `AccessibilityAudit`

Present on URL audits. `status` is `complete` when axe-core ran and
`unavailable` when injection or the scan failed.

```json
{
  "engine": "axe-core",
  "status": "complete",
  "score": 82,
  "violationCount": 3,
  "nodeCount": 7,
  "criticalCount": 0,
  "seriousCount": 2,
  "moderateCount": 1,
  "minorCount": 0,
  "violations": [
    {
      "id": "color-contrast",
      "impact": "serious",
      "help": "Elements must meet minimum color contrast ratio thresholds",
      "description": "...",
      "helpUrl": "https://dequeuniversity.com/rules/axe/4.10/color-contrast",
      "wcag": ["1.4.3"],
      "nodeCount": 4,
      "nodes": [{ "target": ".muted", "html": "<p class=\"muted\">", "summary": null }]
    }
  ],
  "error": null
}
```

The score is heuristic and is **not** a WCAG compliance result. Automated
checks cover only a subset of accessibility requirements.

## 13. `RedesignSpec`

```json
{
  "concept": "Calmer hierarchy with one unmistakable primary action.",
  "rationale": "The current page competes for attention...",
  "tokens": [
    { "name": "color.primary", "value": "#2563EB", "usage": "Primary actions only" }
  ],
  "changes": [
    {
      "area": "Hero actions",
      "issue": "Three equal-weight buttons",
      "change": "Keep one primary and demote the rest to text links.",
      "css": ".hero .secondary { ... }"
    }
  ],
  "componentNotes": ["Use a single button component with size variants."],
  "steps": ["Apply tokens", "Replace hero actions", "Re-check contrast"],
  "generatedAt": "2026-11-08T10:20:00+00:00",
  "provider": "groq",
  "model": "qwen/qwen3.8-27b"
}
```

## 14. `CodeSuggestion`

```json
{
  "summary": "Use a solid brand fill and reserve it for the primary action.",
  "css": ".button--primary { background: #2563EB; color: #fff; }",
  "react": "export function PrimaryButton({ children }) { ... }",
  "notes": ["Verify focus-visible styling."],
  "findingId": "b21d...",
  "generatedAt": "2026-11-08T10:22:00+00:00",
  "provider": "groq",
  "model": "qwen/qwen3.8-27b"
}
```

Generated code is returned for review only. The backend never executes it.

## 15. Update review state

### `PATCH /api/findings/{finding_id}`

JSON body:

| Field | Type | Required | Notes |
|---|---|---|---|
| `status` | `ReviewStatus` | yes | `open`, `acknowledged`, `resolved`, or `ignored`. |
| `note` | string or null | no | At most 1000 characters. |

Semantics:

- A status-only update **preserves** any existing note.
- Sending `note` (including `note: ""`) replaces the note; an empty string
  clears it.
- `reviewedAt` is regenerated by the server on every successful update.
- The updated `Finding` is returned. The dashboard reflects the change
  immediately because counts are computed from finding rows.

```bash
curl -X PATCH http://localhost:8000/api/findings/b21d... ^
  -H "Content-Type: application/json" ^
  -d "{\"status\":\"resolved\",\"note\":\"Fixed in the latest build.\"}"
```

| Status | Condition |
|---|---|
| 200 | Updated finding. |
| 404 | Unknown finding id. |
| 422 | Invalid status or note length. |

## 16. Error statuses at a glance

| Source | Condition | Status |
|---|---|---|
| Vision / assistant | Missing key, unknown provider | 503 |
| Vision / assistant | Timeout | 504 |
| Vision / assistant | Rate limit | 503 with `Retry-After` |
| Vision / assistant | Malformed output or provider failure | 502 |
| URL capture | Invalid or blocked URL | 400 |
| URL capture | Disabled or browser unavailable | 503 |
| URL capture | Page load timeout | 504 |
| URL capture | Capture failure | 502 |
| Upload | Too large | 413 |
| Upload | Unsupported content type | 415 |
| Upload | Invalid or tiny image | 400 |
| Enrichment / export | Missing stored screenshot | 409 |
| Any lookup | Unknown audit or finding | 404 |
| PDF export | ReportLab not installed | 503 |
| Any JSON route | Schema validation failure | 422 |

## 17. Configuration that changes the contract

| Variable | Default | Effect |
|---|---|---|
| `VISION_PROVIDER` | `mock` | `mock`, `groq`, or `gemini`. |
| `MAX_UPLOAD_MB` | `8` | Upload byte limit. |
| `MAX_IMAGE_PIXELS` | `40000000` | Decoded pixel limit. |
| `MAX_IMAGE_DIMENSION` | `2048` | Long-edge resize target. |
| `URL_CAPTURE_ENABLED` | `true` | Disables `/api/audits/url` when false. |
| `URL_CAPTURE_ALLOWED_PORTS` | `80,443` | Reachable ports for capture. |
| `URL_CAPTURE_ALLOW_PRIVATE` | `false` | Test-only escape hatch; keep false. |
| `URL_ACCESSIBILITY_ENABLED` | `true` | Runs axe-core after capture. |
| `VISION_TIMEOUT_SECONDS` | `75` | Provider request timeout. |
