# PixelPilot AI - Architecture

This document describes the implementation that exists in the repository. It is
not a target architecture: every component below is wired, tested, and used by
the running application.

## 1. System overview

PixelPilot AI is a single-user, locally hosted web application. A browser client
sends either a screenshot or a public URL to a FastAPI backend. The backend
normalises the image, optionally captures a page in headless Chromium, asks a
vision model for structured findings, validates the response with Pydantic,
computes heuristic scores, and stores the report in SQLite. The React client
renders the stored report and can request on-demand enrichments and a PDF.

```mermaid
flowchart LR
    U[User] --> FE[React SPA<br/>Vite + TypeScript]
    FE -->|FormData or JSON| API[FastAPI application]

    API --> IMG[Image processing<br/>Pillow]
    API --> GUARD[URL guard<br/>SSRF checks]
    GUARD --> CAP[Playwright<br/>headless Chromium]
    CAP --> AXE[axe-core 4.10.2<br/>vendored]
    AXE --> API

    IMG --> VISION[VisionProvider]
    CAP --> VISION
    VISION --> GROQ[Groq API]
    VISION --> GEM[Google Gemini API]
    VISION --> MOCK[Deterministic mock]

    VISION --> VALID[Pydantic validation<br/>normalisation + dedupe]
    VALID --> SCORE[Heuristic scoring]
    SCORE --> DB[(SQLite)]
    SCORE --> FILES[(storage/uploads)]

    API --> ASSIST[DesignAssistant]
    ASSIST --> JSONCLIENT[Shared JSON client<br/>Groq or Gemini]
    API --> PDF[ReportLab export]

    DB --> API
    FILES --> API
    API -->|camelCase JSON| FE
    PDF -->|application/pdf| FE
```

## 2. Component responsibilities

| Component | Location | Responsibility |
|---|---|---|
| App factory | `backend/app/application.py` | Builds the app, wires CORS, static uploads, routers, and injectable overrides for tests. |
| Settings | `backend/app/core/config.py` | Loads `.env`, validates limits, exposes readiness flags. |
| API routes | `backend/app/api/routes/` | Health, audit lifecycle, enrichments, export, and finding review. |
| API schemas | `backend/app/api/schemas/` | CamelCase request/response contracts and enums. |
| Repository | `backend/app/db/repository.py` | SQLite schema, migrations, persistence, dashboard aggregates. |
| Image processing | `backend/app/services/image_processing.py` | PNG/JPEG validation, EXIF rotation, alpha flattening, size/pixel limits, resize. |
| URL guard | `backend/app/services/url_guard.py` | Scheme, DNS, address, port, and redirect validation for every browser request. |
| URL capture | `backend/app/services/url_capture.py` | Fresh headless browser per capture, viewport rendering, route interception, accessibility scan. |
| Accessibility | `backend/app/services/accessibility.py` | Injects vendored axe-core, runs WCAG A/AA rules, returns a bounded summary. |
| Vision | `backend/app/services/vision.py` | Provider protocol, mock provider, and the audit adapter built on the shared JSON client. |
| JSON transport | `backend/app/services/llm.py` | Groq and Gemini request/response handling with shared error mapping. |
| Prompts | `backend/app/services/prompts.py` | Versioned audit, redesign, and code prompts. |
| Report assembly | `backend/app/services/audit.py` | Converts validated model output into a complete report. |
| Scoring | `backend/app/services/scoring.py` | Priority, category penalties, deduplication, ranking. |
| Storage | `backend/app/services/storage.py` | UUID filenames, safe read/delete, MIME detection. |
| Assistant | `backend/app/services/assistant.py` | Redesign specifications and per-finding CSS/React suggestions. |
| PDF export | `backend/app/services/report_export.py` | ReportLab rendering with escaped dynamic text. |
| Evaluation | `backend/evaluation/` | Fixture generation, manifest, metrics, harness, recorded runs. |

## 3. Request flows

### 3.1 Screenshot upload

1. `POST /api/audits/upload` receives multipart form data (`file`, `viewport`).
2. MIME type, byte size, real image content, pixel count, and dimensions are
   validated. EXIF orientation is applied; alpha is flattened onto white;
   oversized images are resized to a bounded long edge.
3. The vision provider receives the normalised image plus the versioned audit
   prompt and returns a JSON object.
4. Pydantic validates the response. Unknown categories are normalised, invalid
   coordinates are dropped, and a malformed finding is dropped and counted
   rather than failing the audit.
5. Findings are deduplicated, scored, and ranked.
6. The image is written to `backend/storage/uploads/<uuid>.<ext>` and the report
   is persisted in SQLite.
7. The complete report is returned as camelCase JSON.

### 3.2 Public URL capture

1. `POST /api/audits/url` receives `{ "url": ..., "viewport": ... }`.
2. The initial URL is validated by the URL guard.
3. A fresh Chromium context is created. The guard is attached through
   `context.route`, so the initial navigation, every redirect, and every
   subresource request is checked before it leaves the host.
4. The page is rendered at the requested viewport and screenshotted.
5. axe-core is injected and run against WCAG A/AA tags. Results become a bounded
   `AccessibilityAudit` summary. Missing engine, timeout, or CSP errors produce
   `status: "unavailable"` instead of failing the audit.
6. The screenshot follows the same vision, validation, scoring, and persistence
   path as an upload.

### 3.3 On-demand enrichments

- `POST /api/audits/{id}/redesign` loads the stored screenshot and report,
  requests a redesign specification, validates it, and stores it on the audit.
- `POST /api/audits/{id}/findings/{finding_id}/code` requests one CSS/React
  suggestion and upserts it in `code_suggestions`.
- `GET /api/audits/{id}/export` builds a PDF from the stored report, screenshot,
  accessibility summary, redesign, and code suggestions.

A missing stored screenshot returns `409`; an unknown audit or finding returns
`404`.

### 3.4 Finding review

`PATCH /api/findings/{finding_id}` updates `reviewStatus` and an optional
`reviewNote`, and records a server-generated `reviewedAt`. Review state is stored
on the finding row. `resolved` and `ignored` findings are excluded from the
dashboard's open and critical counts; `acknowledged` remains open work.

## 4. Data model

SQLite is used with the standard-library driver. Each operation opens a short
connection, enables foreign keys, and commits or rolls back explicitly.

### `audits`

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | Server-generated audit id. |
| `name` | TEXT | Display name. |
| `created_at` | TEXT | ISO-8601 UTC. |
| `input_type` | TEXT | `screenshot` or `url`. |
| `status` | TEXT | `completed`, `processing`, or `failed`. |
| `score` | INTEGER | Heuristic 0-100 overall score. |
| `finding_count` | INTEGER | Findings recorded at creation time. |
| `critical_count` | INTEGER | Critical findings recorded at creation time. |
| `summary` | TEXT | Model summary. |
| `source_label` | TEXT | Filename or final URL. |
| `viewport` | TEXT | Recorded viewport. |
| `image_url` | TEXT | Public read-only URL. |
| `image_path` | TEXT | Stored filename, used for deletion. |
| `provider` | TEXT | Provider label recorded with the run. |
| `prompt_version` | TEXT | Audit prompt version. |
| `accessibility` | TEXT/JSON | Bounded axe-core summary. |
| `redesign` | TEXT/JSON | Persisted redesign specification. |

### `findings`

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | Server-generated finding id. |
| `audit_id` | TEXT FK | `audits(id) ON DELETE CASCADE`. |
| `position` | INTEGER | Report order. |
| `title`, `category`, `severity` | TEXT | Validated values. |
| `evidence`, `recommendation` | TEXT | Required. |
| `impact`, `confidence`, `reach` | INTEGER | 1-5. |
| `implementation`, `limitations` | TEXT | Optional. |
| `coordinates` | TEXT/JSON | Optional normalised box. |
| `priority` | INTEGER | 0-100. |
| `review_status` | TEXT | `open`, `acknowledged`, `resolved`, `ignored`. |
| `review_note` | TEXT | Optional reviewer note. |
| `reviewed_at` | TEXT | Last review update. |

### `code_suggestions`

| Column | Type | Notes |
|---|---|---|
| `audit_id` | TEXT FK | `audits(id) ON DELETE CASCADE`. |
| `finding_id` | TEXT | Composite primary key with `audit_id`. |
| `payload` | TEXT/JSON | Validated `CodeSuggestion`. |
| `generated_at` | TEXT | ISO-8601 UTC. |

## 5. Scoring

Priority is documented and deterministic:

```
priority = round(impact x confidence x reach / 125 * 100)
```

Category scores start at 100 and subtract a severity-weighted,
priority-scaled penalty for each finding in that category. All six categories are
averaged equally into the overall heuristic audit score. Severity stays
qualitative and independent of the numeric priority.

The axe-core accessibility score is separate: each violation subtracts
`critical 18`, `serious 10`, `moderate 5`, or `minor 2`, clamped to 0-100. It is
labelled heuristic and is not a WCAG compliance result.

## 6. Security and trust boundaries

- **Keys never reach the browser.** Provider credentials are read from
  environment variables in the backend only.
- **URLs are untrusted.** Every request the browser makes passes through the URL
  guard. Only `http`/`https`, allowed ports (80/443 by default), and public
  addresses are reachable. Loopback, private, link-local, multicast, and
  reserved destinations are blocked. `URL_CAPTURE_ALLOW_PRIVATE=true` is a
  test-only escape hatch.
- **Uploads are isolated.** Files are written outside the frontend bundle with
  server-generated UUID names and served read-only at `/api/uploads/...`.
  Deleting an audit deletes its file.
- **Model output is untrusted.** All findings pass through Pydantic. Invalid
  coordinates and individual malformed findings are dropped. Generated code is
  displayed, never executed. PDF text is escaped before ReportLab parses it.
- **Errors are mapped, not leaked.** Provider and capture errors become stable
  HTTP statuses with useful, non-sensitive messages. API keys and raw page
  content are not logged.

## 7. Error mapping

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
| Any audit/finding lookup | Unknown id | 404 |
| PDF export | ReportLab not installed | 503 |

## 8. Deployment shape

The repository targets local development and a single-user demo:

- Backend: `uvicorn app.main:app --reload` on port 8000.
- Frontend: Vite dev server on port 3000, or a static build served separately.
- Persistence: `backend/pixelpilot.db` plus `backend/storage/uploads/`.
- Optional: Chromium installed with `python -m playwright install chromium`.

Production hardening (authentication, multi-user ownership, managed database,
egress rules, monitoring, cost controls) is explicitly future work.
