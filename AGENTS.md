# AGENTS.md

Guidance for AI coding agents and contributors working on PixelPilot AI.

## Project

PixelPilot AI is a GenAI UI/UX audit app. A user uploads a screenshot or submits
a public URL; the FastAPI backend validates the input, captures public pages in
headless Chromium when needed, calls a vision model behind a provider adapter,
validates the structured response, computes heuristic scores, stores the audit
in SQLite, and returns a report to the React frontend.

- Frontend: React 19 + Vite + TypeScript + Tailwind CSS (`frontend/`)
- Backend: FastAPI + Pydantic + Pillow + Playwright + SQLite (`backend/`)
- Plan: `README.md` (also `PixelPilot_AI_Project_Plan.docx`)
- Working directory is a Windows machine; commands below use PowerShell.

## Commands

```powershell
# Backend tests (85 currently, including one real Chromium capture)
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Install the headless browser used by URL capture (once per environment)
cd backend
.\.venv\Scripts\python.exe -m playwright install chromium

# Backend dev server
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload

# Frontend checks
cd frontend
npm run lint
npm run build
npm run dev
```

Always run both the backend tests and the frontend build/lint after changes.

## Architecture

```
backend/app/
  application.py        create_app() factory; optional overrides for tests
  main.py               uvicorn entry point (app = create_app())
  core/config.py        .env loading + Settings (keys, limits, paths)
  api/deps.py           FastAPI dependencies (settings, database, provider, capturer)
  api/routes/health.py  GET /api/health
  api/routes/audits.py  upload, URL capture, list, summary, detail, delete
  api/schemas/          Pydantic request/response contracts (camelCase)
  db/repository.py      SQLite schema + repository methods
  services/
    image_processing.py PNG/JPEG validation, EXIF, alpha flatten, resize
    prompts.py           versioned audit prompt
    vision.py            provider protocol, Groq adapter, offline mock
    scoring.py           priority, category scores, dedupe, ranking
    storage.py           UUID image storage and safe deletion
    audit.py             report assembly from a validated provider response
    url_guard.py         SSRF validation (scheme, DNS, address, port)
    url_capture.py       Playwright capture, guard routing, error mapping
```

## Important conventions

1. **Never expose API keys to the frontend.** Provider calls happen only in the
   backend. Keys live in `.env` (root or `backend/.env`), which is gitignored.
2. **The JSON contract is camelCase.** Pydantic models inherit `ApiModel`
   (`alias_generator=to_camel`, `populate_by_name=True`). Keep the TypeScript
   interfaces in `frontend/src/types/audit.ts` in sync.
3. **Validate model output, never trust it.** All provider findings pass through
   Pydantic (`FindingBase` / `VisionResponse`). Invalid coordinates are dropped
   rather than failing an entire audit. Unknown category labels are normalised.
4. **Keep the prompt versioned.** Bump `AUDIT_PROMPT_VERSION` in
   `services/prompts.py` when changing instructions; stored audits record it.
5. **Do not use `mockData.ts` in `services/api.ts`.** The frontend talks to the
   real API. The backend's `MockVisionProvider` is the offline fallback.
6. **Scoring is heuristic.** Priority is
   `round(impact * confidence * reach / 125 * 100)`. Category scores subtract a
   severity-weighted, priority-scaled penalty from 100. All six categories are
   averaged equally. Do not claim objective UX accuracy.
7. **Uploaded images stay outside the frontend bundle.** They are written to
   `backend/storage/uploads/` with server-generated UUID filenames and served
   read-only at `/api/uploads/...`. Delete the file when deleting the audit.
8. **Tests must use the factory.** Import `create_app` from
   `app.application`, not `app.main`, so tests get a temporary SQLite database
   and upload directory. `tests/conftest.py` shows the pattern. Inject a fake or
   mock provider instead of calling a real API.
9. **Error handling matters.** Map provider errors to useful HTTP statuses:
   missing key/unknown provider -> 503, timeout -> 504, rate limit -> 503 with
   `Retry-After`, malformed output/provider failure -> 502. URL capture maps
   invalid/blocked URL -> 400, disabled or browser unavailable -> 503, timeout
   -> 504, capture failure -> 502. The frontend shows these messages and offers
   retry.
10. **URLs are untrusted input.** Every URL the browser touches - the initial
    navigation, redirects, and subresources - goes through
    `services/url_guard.py` via `context.route`. Never bypass it, and never
    allow private/loopback/link-local/reserved targets outside the explicit
    `URL_CAPTURE_ALLOW_PRIVATE` test escape hatch. Use a fresh browser per
    capture and keep JavaScript isolated from the host.
11. **Do not add new dependencies casually.** `httpx`, `Pillow`,
    `python-dotenv`, `python-multipart`, `playwright`, `pytest`, and Pydantic are
    already installed. SQLite uses the standard library. URL capture also needs
    the Chromium binary from `playwright install chromium`; a missing binary is
    reported as a 503, not a crash.

## Environment defaults

`.env.example` defaults to:

```env
VISION_PROVIDER=mock
GROQ_VISION_MODEL=qwen/qwen3.8-27b
DATABASE_URL=sqlite:///./pixelpilot.db
MAX_UPLOAD_MB=8
URL_CAPTURE_ENABLED=true
URL_CAPTURE_ALLOWED_PORTS=80,443
URL_CAPTURE_ALLOW_PRIVATE=false
```

The mock provider makes the full app testable without a key. For live model
calls set `VISION_PROVIDER=groq` and `GROQ_API_KEY=...`. The Groq model ID was
verified against Groq's vision docs; recheck it if calls start failing.
URL capture needs Chromium installed in the backend environment. Set
`URL_CAPTURE_ALLOW_PRIVATE=true` only for local integration tests; production
deployments should keep it false and add network egress rules.

## Current phase and next work

Completed: screenshot upload and guarded public-URL capture -> vision ->
validated findings -> scoring -> SQLite history -> report UI, plus delete and
dashboard summary. SSRF protections cover the initial URL, redirects, and every
browser request; the test suite includes a real Chromium capture.

Not built yet:

1. axe-core/browser-derived accessibility checks.
2. Redesign specifications and per-finding CSS/React suggestions.
3. PDF export.
4. Gemini provider adapter.
5. Human-reviewed evaluation set and metrics.

When adding these, keep the same vertical-slice approach: schema -> service ->
tested route -> frontend state -> documentation.
