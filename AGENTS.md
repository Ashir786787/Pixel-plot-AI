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
# Root commands (work from the repository root)
npm install     # also installs the frontend dependencies
npm run dev     # API + React app together
npm test        # backend test suite
npm run lint    # frontend lint
npm run build   # frontend production build

# Backend tests directly (151 currently, including one real Chromium capture)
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

# Evaluation (offline baseline; real pages use a separate manifest)
cd backend
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider mock --manifest evaluation\cases\real\manifest.json `
  --name mock-real-captures

# Live HTTP smoke test of a running server (upload, enrichments, review,
# PDF, URL capture, SSRF, deletion); waits out provider rate limits
cd backend
.\.venv\Scripts\python.exe evaluation\live_smoke.py --pace 70
```

Always run both the backend tests and the frontend build/lint after changes.

## Architecture

```
backend/app/
  application.py        create_app() factory; optional overrides for tests
  main.py               uvicorn entry point (app = create_app())
  core/config.py        .env loading + Settings (keys, limits, paths)
  api/deps.py           FastAPI dependencies (settings, database, provider, capturer)
  api/routes/health.py  GET /api/health (admin-only provider details)
  api/routes/auth.py    first-run setup, self-service signup, login/logout,
                        profile, password, account
  api/routes/users.py   admin-only create/list/update/remove workspace accounts
  api/routes/uploads.py authenticated, owner-checked screenshot delivery
  api/routes/audits.py  upload, URL capture, list, summary, detail, delete,
                        redesign, per-finding code, PDF export
  api/routes/competitors.py authorized competitor capture + comparison
  api/routes/findings.py PATCH review status/note for one finding
  api/routes/chat.py    per-account assistant transcript and replies
  api/schemas/          Pydantic request/response contracts (camelCase)
  db/repository.py      SQLite schema + repository methods
  services/
    auth.py              PBKDF2 password hashing and opaque session tokens
    image_processing.py PNG/JPEG validation, EXIF, alpha flatten, resize
    prompts.py           versioned audit/redesign/code prompts
    llm.py               shared Groq + Gemini JSON transport
    vision.py            vision provider protocol, adapters, offline mock
    scoring.py           priority, category scores, dedupe, ranking
    storage.py           UUID image storage and safe deletion
    audit.py             report assembly from a validated provider response
    audit_pipeline.py    shared analyse + persist pipeline for uploads/captures
    comparison.py        heuristic matching of two stored reports
    url_guard.py         SSRF validation (scheme, DNS, address, port)
    url_capture.py       Playwright capture, guard routing, error mapping
    accessibility.py     vendored axe-core injection and bounded summary
    assistant.py         redesign specs and per-finding code suggestions
    chat.py              per-account assistant protocol, mock and LLM replies
    report_export.py     ReportLab PDF rendering
    vendor/axe.min.js    vendored axe-core 4.10.2 bundle + license
  evaluation/            fixture generator, manifests, metrics, harness, live smoke, recorded runs
```

The React app requests `/api/...` on its own origin; the Vite dev and preview
servers proxy those calls to `http://127.0.0.1:8000`, so the browser never
depends on CORS or on how `localhost` resolves. Set `VITE_API_PROXY_TARGET` to
change the proxy target, or `VITE_API_BASE_URL` only when the UI is served from
a different origin than the API.

## Important conventions

1. **Never expose API keys to the frontend.** Provider calls happen only in the
   backend. Keys live in `.env` (root or `backend/.env`), which is gitignored.
2. **The JSON contract is camelCase.** Pydantic models inherit `ApiModel`
   (`alias_generator=to_camel`, `populate_by_name=True`). Keep the TypeScript
   interfaces in `frontend/src/types/audit.ts` in sync.
3. **Validate model output, never trust it.** All provider findings pass through
   Pydantic (`FindingBase` / `VisionResponse`). Invalid coordinates are dropped
   rather than failing an entire audit. Unknown category labels are normalised.
4. **Keep the prompts versioned.** `services/prompts.py` exports
   `AUDIT_PROMPT_VERSION`, `REDESIGN_PROMPT_VERSION`, and `CODE_PROMPT_VERSION`.
   Bump the relevant version when changing instructions; stored audits record
   the audit prompt version.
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
    `python-dotenv`, `python-multipart`, `playwright`, `pytest`, `reportlab`, and
    Pydantic are already installed. SQLite uses the standard library. URL capture
    also needs the Chromium binary from `playwright install chromium`; a missing
    binary is reported as a 503, not a crash.
12. **Accessibility results are supplementary.** axe-core only runs on URL
    captures, covers WCAG A/AA rules, and returns a bounded summary. Export the
    engine version with the report, keep the score heuristic, and never claim
    WCAG compliance or that screenshots prove semantic accessibility.
13. **Generated content is untrusted.** Redesign specs, code suggestions, and
    PDF text are validated and escaped before rendering. Never execute generated
    code; show it for review. The PDF export escapes all dynamic text because
    ReportLab paragraphs parse a small XML dialect.
14. **Enrichments are on demand and persisted per audit.** Redesign lives on the
    audit row; code suggestions live in `code_suggestions` keyed by
    `(audit_id, finding_id)`. A missing stored screenshot returns 409 rather than
    silently generating from nothing.
15. **Review state is per finding.** Findings default to `open`; `resolved` and
    `ignored` are excluded from the dashboard's open/critical counts, while
    `acknowledged` still counts as open work. A status-only PATCH keeps the
    existing note; send `note: ""` to clear it.
16. **Accounts are first-party and local.** The first setup creates the only
    admin; later accounts are created by an admin. Passwords use
    `services/auth.py` (PBKDF2-HMAC-SHA256), and sessions are opaque random
    tokens stored as SHA-256 hashes in SQLite behind an HttpOnly SameSite=Lax
    cookie. Never store or log a plaintext token or password.
17. **Ownership is enforced in the repository.** Pass `owner_id=owner_scope(user)`
    when reading or mutating audits and images; admins use `None` (whole
    workspace), members use their user id. New audits always record the creating
    user's id as `owner_id`. Every new audit-scoped route needs an ownership test
    for a member, not only an admin-path test.
18. **Never expose provider or system details to members.** `/api/health` returns
    provider/model fields only for admins. The settings page shows provider and
    system readiness to admins and account-only controls to members.
19. **Assistant transcripts are per account.** Chat rows are scoped by `user_id`;
    an attached audit must pass the same owner check as the report routes. The
    assistant is given bounded, non-confidential context and must never claim
    measured behaviour or WCAG compliance. Signup only creates members: the first
    account still comes from first-run setup, and `ALLOW_SIGNUP=false` closes
    self-service registration without affecting the admin user portal.
20. **Competitor capture reuses the guarded pipeline.** `POST /api/competitors/capture`
    requires `authorizationConfirmed: true` and an owned completed baseline
    audit, then runs the same `services/audit_pipeline.py` path and URL guard as
    `/api/audits/url`. Store the captured page as a normal owned audit (with the
    `Competitor ·` name prefix) so history, deletion, and ownership rules keep
    working. Comparisons stay heuristic: density/viewport differences and a
    screenshot-vs-URL baseline must stay visible as notes, never be hidden.

## Environment defaults

`.env.example` defaults to:

```env
VISION_PROVIDER=mock
GROQ_VISION_MODEL=qwen/qwen3.8-27b
GEMINI_VISION_MODEL=gemini-2.5-flash
DATABASE_URL=sqlite:///./pixelpilot.db
MAX_UPLOAD_MB=8
ALLOW_SIGNUP=true
URL_CAPTURE_ENABLED=true
URL_CAPTURE_ALLOWED_PORTS=80,443
URL_CAPTURE_ALLOW_PRIVATE=false
URL_ACCESSIBILITY_ENABLED=true
```

The mock provider makes the full app testable without a key. For live model
calls set `VISION_PROVIDER=groq` and `GROQ_API_KEY=...`, or
`VISION_PROVIDER=gemini` and `GEMINI_API_KEY=...`. The Groq model ID was verified
against Groq's vision docs; recheck it if calls start failing. URL capture needs
Chromium installed in the backend environment. Set `URL_CAPTURE_ALLOW_PRIVATE=true`
only for local integration tests; production deployments should keep it false
and add network egress rules. PDF export needs `reportlab`; a missing package is
reported as 503 by the export route.

## Current phase and next work

Completed: screenshot upload and guarded public-URL capture -> vision ->
validated findings -> scoring -> SQLite history -> report UI, plus browser-derived
axe-core checks, on-demand redesign specs, per-finding CSS/React suggestions,
PDF export, Groq and Gemini adapters, and a 16-case evaluation harness with
recorded results, including a recorded five-case live real-page subset. SSRF
protections cover the initial URL, redirects, and every browser request; the
test suite includes a real Chromium capture. Local first-party accounts, admin
and member roles, first-run setup, self-service member signup, per-user audit
ownership, an admin user portal, member-only settings, and a per-account AI
assistant with report context are in place, and the competitor-analysis
workspace captures an authorized public page through the guarded pipeline and
compares it with an owned report. The Design Lab workspace lets a user pick any
completed analysis, generate or regenerate the stored redesign specification,
and review the same validated content shown in the report.
`evaluation/live_smoke.py` authenticates before exercising the running server
over HTTP; the mock run passed 53/53 checks.

Still open:

1. Multi-reviewer labels, precision, actionability, and a held-out split for the
   real-page evaluation set (currently 16 cases: five synthetic plus eleven
   single-reviewer real snapshots).
2. Frontend automated tests; deployment hardening for the local accounts
   (managed secrets, HTTPS-only cookies, rate limiting, audit logging);
   token-cost tracking.
3. Render the presentation deck from `docs/presentation-outline.md`.

Keep the same vertical-slice approach when adding these: schema -> service ->
tested route -> frontend state -> documentation.
