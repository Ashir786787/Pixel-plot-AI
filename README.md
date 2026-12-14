# Pixel Plot

**AI-assisted website auditing and improvement platform**

> This repository is being expanded incrementally from the original PixelPilot AI
> MVP into Pixel Plot. The product source of truth is
> [`docs/PIXEL_PLOT_BUILD_SPEC.md`](docs/PIXEL_PLOT_BUILD_SPEC.md). Stage 1
> replaced the light UI foundation with the dark Pixel Plot design system. Stage 2
> added the responsive workspace shell: grouped navigation for every planned
> module, truthful module availability pages, route loading/error/not-found
> states, collapsible and mobile navigation, a projects-availability page, a real
> reports list with per-analysis PDF export, and an overview that only plots score
> trends and severity when real data exists. Accounts and project records remain
> later work.

Pre-Development Plan, Technical Blueprint, Timeline & Implementation Roadmap

*Generative AI Subject Project*
Planning baseline: 3-4 weeks · Individual or small-team build · MVP-first approach

---

## Repository Status

| Area | State |
|---|---|
| Frontend UI (React 19 + Vite + TypeScript + Tailwind CSS) | Complete interface, wired to the live API |
| Pages | Login, self-service signup, first-run setup, User management, Overview, New Analysis, Projects (availability), Analysis History, Compare Analyses, Competitor Analysis, Design Lab, Reports, module status pages, Audit Report, Settings |
| Backend (FastAPI + Pydantic) | Upload, guarded URL capture, vision adapters, validation, scoring, persistence |
| Accounts and sessions | Local first-party accounts, self-service signup, PBKDF2 password hashing, HttpOnly session cookies, admin and member roles |
| Vision model integration | Groq and Gemini adapters plus an offline mock provider |
| Persistence | SQLite audit history, per-user ownership, enrichment persistence, retrieval and deletion |
| URL capture | Playwright capture of public pages with SSRF protections and axe-core checks |
| Accessibility checks | axe-core 4.10.2 (vendored) on URL captures, stored as a bounded summary |
| Redesign / code suggestions | Generated on demand, validated, persisted, shown in the report, and explored in the Design Lab workspace |
| AI assistant | Per-account chat with optional audit context; offline mock and provider-backed replies, persisted per account |
| PDF export | ReportLab report with findings, accessibility, redesign, and code suggestions |
| Evaluation | 16 reviewed cases: five synthetic fixtures plus eleven dated real-page snapshots, metric harness, recorded results |
| Tests | 169 backend tests passing; frontend build and lint clean; live HTTP smoke script (53/53 checks with auth) |

### What works end to end

- Local workspace accounts: the first-run setup screen creates the workspace
  admin, and that admin can add, reset, demote, or remove members from a
  dedicated user-management page. After setup, the signup page lets people
  create their own member account unless the deployment sets
  `ALLOW_SIGNUP=false`. Passwords use PBKDF2-HMAC-SHA256 and sessions are opaque
  tokens stored as SHA-256 hashes behind an HttpOnly SameSite=Lax cookie.
- Per-user data isolation: members only see their own analyses and screenshots.
  Admins see the whole workspace. Removing an account ends its sessions and
  transfers its analyses to the acting admin instead of deleting them.
- Members get account settings only: change their own password or delete their
  account. Provider, model, and system-readiness details are returned only to a
  signed-in admin.
- Per-account AI assistant: the floating assistant answers questions about the
  signed-in user's stored analyses and can attach the open report as context.
  Transcripts are stored per account, can be cleared, and use the offline mock
  when no provider key is configured. Replies are clearly labelled as AI
  guidance, not measured user behaviour or WCAG compliance.
- Screenshot upload with real PNG/JPEG validation, EXIF rotation, alpha
  flattening, pixel/size limits, and resizing to a bounded long edge.
- Pluggable vision service: `VISION_PROVIDER=mock` works entirely offline;
  `VISION_PROVIDER=groq` calls Groq's OpenAI-compatible vision endpoint with
  JSON mode and the verified `qwen/qwen3.8-27b` model; `VISION_PROVIDER=gemini`
  calls Google's `generateContent` API through the same validated transport.
- Strict Pydantic validation of model output, category/severity normalisation,
  duplicate removal, and the documented priority formula. Invalid coordinates
  are dropped, and a single malformed finding is dropped and counted instead of
  failing an otherwise usable audit.
- Transparent category scoring across all six categories plus an overall
  heuristic audit score.
- SQLite persistence, dashboard summary, audit history, report retrieval, and
  deletion of both metadata and the stored screenshot.
- Transparent before/after comparison of two completed analyses: overall and
  category score deltas, persistent findings, and newly added or no-longer-detected
  findings. Different input type, viewport, or prompt version, an incomplete
  audit, and heuristic-score limits are surfaced as explicit notes instead of
  being hidden.
- Competitor analysis workspace: pick one of your completed analyses as the
  baseline, confirm that a public competitor page may be reviewed, and capture it
  through the same guarded Chromium, vision-validation, scoring, and persistence
  pipeline. The captured page is stored as its own history entry and compared
  with your baseline; private addresses stay blocked and both sides should use
  the same viewport.
- Guarded public URL capture through headless Chromium: the page is rendered at
  the selected viewport, screenshotted, and pushed through the same vision,
  validation, scoring, and persistence pipeline as uploads.
- Browser-derived accessibility checks: axe-core 4.10.2 is vendored and injected
  into the captured page. WCAG A/AA violations become a bounded summary with
  impact counts and a heuristic accessibility score. Missing engine, timeout,
  or CSP failure reports `status: "unavailable"` instead of breaking the audit.
- SSRF defences on the initial URL, every redirect, and every subresource
  request: only http/https on public addresses and allowed ports (80/443 by
  default) are reachable; loopback, private, link-local, multicast, and
  reserved destinations are blocked.
- Redesign specifications generated on demand from the screenshot and report:
  concept, design tokens, five or fewer targeted changes, verification steps,
  and a provider/model record. Results are validated and persisted.
- Design Lab workspace (`/modules/design-lab`): pick any completed analysis,
  load its stored report, generate or regenerate a saved redesign
  specification, and review tokens, per-area changes, component guidance, and
  implementation steps. The same specification appears inside the audit report;
  the workspace only reuses that service, and every screen labels the output as
  AI guidance that needs human review.
- Per-finding CSS/React implementation suggestions generated on demand, with
  copy buttons in the report and persistence against the finding.
- Per-finding review state (`open`, `acknowledged`, `resolved`, `ignored`) with
  an editable note and timestamp, persisted through
  `PATCH /api/findings/{finding_id}`. The report can filter findings by severity,
  open/done state, and text; resolved and ignored findings are excluded from the
  dashboard's open and critical finding counts.
- PDF export that includes the summary, score breakdown, findings, accessibility
  summary, redesign specification, and generated code suggestions.
- Frontend loading, progress, retry, empty, not-found, and backend-unavailable
  states. The report displays the actual uploaded or captured screenshot and AI
  summary.

### Not built yet / future work

- Real-product evaluation set with multiple human reviewers, precision, and
  actionability ratings. The committed set now has 16 cases (five synthetic plus
  eleven real-page snapshots), but the real captures have one reviewer and no
  held-out split.
- Frontend automated tests and a clean-setup CI workflow.
- Deployment hardening for the local accounts: managed secrets, HTTPS-only
  cookies, rate limiting, and audit logging. The current accounts and sessions
  are designed for a single trusted server, not public multi-tenant hosting.
- Cost tracking against a billing plan. The app records provider/model and
  latency, not token cost.

### Getting started

**Run everything from the repository root**

```powershell
npm install            # installs the frontend dependencies too
npm run dev            # API on http://127.0.0.1:8000 + UI on http://localhost:3000
npm test               # backend test suite (169 tests)
npm run lint           # frontend lint
npm run build          # production build in frontend/dist
npm run preview        # preview the production build
```

The first run also needs the backend virtualenv and a `.env` file; see
**Backend** below. `npm run dev:backend` and `npm run dev:frontend` start one
side only.

Press `Ctrl+C` to stop both. The launcher uses `backend/.venv` and the Vite
project in `frontend/`; it adds no npm dependencies. The React app calls `/api`
on its own origin and Vite proxies those requests to `http://127.0.0.1:8000`,
so CORS and hostname differences cannot break the connection.

**Backend**

```bash
copy .env.example .env
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
python -m playwright install chromium
uvicorn app.main:app --reload # http://localhost:8000  (docs at /docs)
```

`playwright install chromium` downloads the headless browser used by URL
capture. Skipping it only disables URL mode; screenshot uploads still work. If
Chromium cannot be launched, `POST /api/audits/url` returns 503 and the UI shows
a retryable error.

The default `.env` uses the offline mock provider, so no API key is required
for development. Open the app and complete the first-run setup screen to create
the workspace admin account; add members from **User management**, or let people
sign up themselves while `ALLOW_SIGNUP=true` (the default). Accounts and sessions
are stored locally in SQLite. To use the real model, set:

```env
VISION_PROVIDER=groq
GROQ_API_KEY=your-key
GROQ_VISION_MODEL=qwen/qwen3.8-27b
```

The backend loads `.env` from either the project root or `backend/.env`.
SQLite data is stored in `backend/pixelpilot.db`; screenshots are stored in
`backend/storage/uploads/` and served read-only at `/api/uploads/...`.

**Frontend**

```bash
npm run dev:frontend          # http://localhost:3000 (root command)
# or, from frontend/
npm install
npm run dev
```

The dev server proxies `/api` to `http://127.0.0.1:8000`, so no frontend `.env`
file is required. Only set `VITE_API_BASE_URL` in `frontend/.env.local` when the
UI is served from a different origin than the API (for example a static host).
Use `VITE_API_PROXY_TARGET` to point the dev proxy at a different backend port.

**Troubleshooting**

If the dashboard says *Could not reach the PixelPilot backend*:

1. Make sure both processes are running - start them together with
   `npm run dev` from the repository root.
2. Open `http://127.0.0.1:8000/api/health` in a browser. It should return JSON
   with `"status": "ok"`.
3. If port 8000 is busy, stop the other process. The launcher prints which
   port it is using and refuses to start on a conflict.
4. Check the terminal for Python errors (missing key, missing dependency, or
   Chromium not installed). The launcher waits for the API and reports when it
   is ready.

**Checks**

From the repository root:

```powershell
npm test        # backend: 169 pytest tests
npm run lint    # frontend: oxlint
npm run build   # frontend: TypeScript + Vite production build
```

### Documentation

- [`docs/project-plan.md`](docs/project-plan.md) - scope, milestones, decisions, and delivery status.
- [`docs/architecture.md`](docs/architecture.md) - components, request flows, data model, security, and error mapping.
- [`docs/api-contract.md`](docs/api-contract.md) - every endpoint, camelCase schemas, enums, and curl examples.
- [`docs/test-plan.md`](docs/test-plan.md) - 169-test breakdown, manual checklist, and known gaps.
- [`docs/project-report.md`](docs/project-report.md) - final written report with evaluation results and limitations.
- [`docs/presentation-outline.md`](docs/presentation-outline.md) - slide plan, demo script, and backup plan.
- [`sample-data/README.md`](sample-data/README.md) - dataset structure and the real-screenshot labelling workflow.
- [`backend/evaluation/README.md`](backend/evaluation/README.md) - metrics, matching rule, and recorded runs.

Key API endpoints: `GET /api/health`, `POST /api/auth/setup`,
`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/audits/upload`,
`POST /api/audits/url`, `GET /api/audits`, `GET /api/audits/summary`,
`GET /api/audits/compare?base={id}&target={id}`,
`POST /api/competitors/capture`,
`GET /api/audits/{id}`, `DELETE /api/audits/{id}`,
`POST /api/audits/{id}/redesign`,
`POST /api/audits/{id}/findings/{finding_id}/code`,
`PATCH /api/findings/{finding_id}`,
`GET /api/chat/messages`, `POST /api/chat/messages`,
`DELETE /api/chat/messages`, and
`GET /api/audits/{id}/export`.

The enrichment and export endpoints work on a stored audit:

- `POST /api/audits/{id}/redesign` generates and persists a redesign
  specification.
- `POST /api/audits/{id}/findings/{finding_id}/code` generates and persists a
  CSS/React suggestion for one finding.
- `PATCH /api/findings/{finding_id}` sets `reviewStatus`, an optional
  `reviewNote`, and a server-generated `reviewedAt`; the updated finding is
  returned.
- `GET /api/audits/{id}/export` returns a PDF attachment built from the stored
  report and any generated enrichments.
- `GET /api/audits/compare?base={id}&target={id}` compares two stored reports.
  Findings are matched by normalized title and category, and the response
  includes explicit notes when comparison conditions differ.
- `POST /api/competitors/capture` captures one authorized public competitor page
  and returns its comparison with an owned completed audit. The captured report
  is persisted with a `Competitor ·` name prefix. It requires
  `authorizationConfirmed: true` and uses the same URL guard and capture limits
  as `POST /api/audits/url`.

Provider and capture errors map to the same useful HTTP statuses: missing or
unknown provider key -> 503, timeout -> 504, rate limit -> 503 with
`Retry-After`, malformed output or provider failure -> 502. A missing stored
screenshot during enrichment -> 409; an unknown audit or finding -> 404.

URL capture is submitted as JSON:

```json
{ "url": "https://example.com/pricing", "viewport": "1440 x 900" }
```

URL errors map to HTTP statuses the UI can act on: invalid or blocked URL → 400,
capture disabled or browser unavailable → 503, load timeout → 504, and a failed
render → 502. Private-address capture is disabled by default;
`URL_CAPTURE_ALLOW_PRIVATE=true` exists only for local integration tests.

Competitor capture takes the same URL and viewport plus the owned baseline and an
explicit authorization confirmation:

```json
{
  "baseAuditId": "aud-1234",
  "url": "https://competitor.example/pricing",
  "viewport": "1440 x 900",
  "authorizationConfirmed": true
}
```

The response is the same comparison shape returned by
`GET /api/audits/compare`; the new competitor report can then be opened or deleted
like any other analysis.

**Evaluation**

```powershell
cd backend
.\.venv\Scripts\python.exe evaluation\generate_cases.py
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock

# Real-page snapshots live in a separate manifest
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider mock --manifest evaluation\cases\real\manifest.json `
  --name mock-real-captures

# Live run; the Groq free tier needs spacing between image requests
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider groq --min-retry-wait 70 --max-retry-wait 90 `
  --transient-retries 2 --delay 20 --max-completion-tokens 2048
```

The repository now has 16 evaluation cases: five deterministic synthetic
screenshots and eleven real public pages captured on 2026-11-08. The real-page
labels were written from DOM measurements and axe-core before the model ran;
they are single-reviewer labels, not a production benchmark. Recorded live runs
cover the five synthetic cases and a five-case real subset; the latter completed
4/5 cases, cited one free-tier rate-limit failure, and recalled 6/13 labelled
issues. The matching rule, recorded results, and limitations are documented in
`backend/evaluation/README.md`; the real set has its own
`backend/evaluation/cases/real/README.md`. Metrics describe agreement with these
fixtures, not objective UX accuracy.


---

## 1. Executive Summary

PixelPilot AI is a web application that helps developers and designers review website and application interfaces. A user uploads a screenshot or submits a permitted public website URL. PixelPilot analyzes the visible interface with a vision-capable language model, identifies potential design and usability issues, ranks findings, and recommends practical improvements. The platform will combine generative AI with deterministic checks where possible, then present results in a professional dashboard.

**Project goal**
Build a credible, demonstrable GenAI product—not merely a chatbot—that turns visual input into evidence-linked, prioritized, actionable UI/UX feedback.

**Target users**

- Frontend developers who want a second opinion on page layout and visual consistency.
- UI/UX students and designers who need a structured first-pass design review.
- Small teams that want to document issues and compare design iterations.

**Core promise and limitations**
PixelPilot provides AI-assisted design feedback. It does not replace professional usability research, guarantee conversion improvements, or claim to verify functionality from a screenshot alone. The report must distinguish visible observations, judgments, and properties that need browser testing.

---

## 2. Problem Statement, Objectives & Scope

**Problem statement**
Manual interface reviews can be time-consuming and inconsistent. Developers may overlook weak visual hierarchy, spacing inconsistencies, readability concerns, and potential accessibility barriers. PixelPilot aims to make an initial design review faster and more structured by using multimodal GenAI alongside objective browser-based checks.

**Objectives**

- Accept screenshot uploads and, in the MVP, a user-provided public URL for controlled browser capture.
- Analyze screenshots with a vision-capable model.
- Return validated structured findings with category, evidence, severity, confidence, impact, and recommendation.
- Calculate transparent prioritization and category scores.
- Save audit history and let users revisit reports.
- Add selected differentiators: redesign specification, developer suggestions, and PDF export if time allows.
- Evaluate findings against a small human-reviewed screenshot set and document limitations.

---

## 3. Visual Design Direction

Use a polished, calm SaaS interface. The product should feel like a professional developer tool, with a restrained dark navy/white base, blue accent, neutral surfaces, and severity colors used only for meaningful status. Avoid excessive gradients, clutter, or oversized decorative elements.

| Design area | Plan |
|---|---|
| Brand | PixelPilot AI; tagline: "See the issues. Know the next move." |
| Color direction | Navy `#142542`, blue `#2563EB`, white `#FFFFFF`, light background `#F5F7FB`, neutral text `#2D3748` |
| Typography | Inter or a comparable modern sans-serif; clear type scale and readable line height |
| Layout | Desktop-first SaaS dashboard that remains responsive on tablet and mobile |
| Components | Sidebar/navigation, top bar, upload dropzone, audit cards, category score cards, finding cards, filters, charts, report actions |
| Interaction style | Clear loading/progress states, useful empty states, understandable errors, keyboard-accessible controls |
| Visual hierarchy | Primary action "New Audit"; reports prioritize highest-value findings, with details available on demand |

**Page structure**

| Page | Main content | Priority |
|---|---|---|
| Dashboard | Welcome header, New Audit action, recent audits, summary cards, empty state for first use. | MVP |
| New Audit | Screenshot drag-and-drop, file picker, URL input, viewport options, privacy note, Analyze button. | MVP |
| Audit Report | Original preview, heuristic score, category breakdown, prioritized findings, recommendations, limitations. | MVP |
| Audit History | Search/filter audits, date, input type, status, score, reopen report, delete. | MVP |
| Finding Details | Evidence, why it matters, recommended fix, confidence, severity, optional code snippet. | MVP / enhanced |
| Redesign Studio | Original vs proposed design direction, design tokens, implementation suggestions. | Phase 2 |
| Settings/About | Provider status, privacy, model disclaimer, project information. | Basic |

---

## 4. Feature Scope and Priorities

### MVP: must-have

- Screenshot upload (PNG/JPG), preview, type and size validation.
- Backend endpoint that calls the vision model securely.
- Structured report validated by Pydantic.
- Six analysis categories: visual hierarchy; spacing/alignment; typography/readability; consistency; visible accessibility concerns; usability/conversion opportunities.
- Severity, confidence, impact, evidence, recommendation, and limitation fields.
- Transparent sorting/prioritization score and category summaries.
- SQLite persistence and audit history.
- Loading, failure, retry, and no-findings states.
- Basic test suite and clear README setup instructions.

### MVP+ / Phase 2

- Public URL capture through isolated Playwright browser with SSRF protections.
- Basic axe-core checks and browser-derived measurements.
- Before/after layout specification or generated redesign concept.
- CSS/React implementation suggestions for selected findings.
- PDF report export.
- Reliable screenshot annotations only when coordinates are available and validated.

### Do not include in the first release

- Automatic edits to live websites or deployment of generated code.
- Full multi-user SaaS billing and subscription management.
- Large-scale crawling of entire domains.
- Claims that AI scores objectively measure UX or predict sales/conversions.
- A vector database unless a later, real retrieval requirement appears.

---

## 5. Recommended Languages & Technology Stack

| Layer | Technology | Reason |
|---|---|---|
| Frontend language | TypeScript | Safer data contracts and maintainable React components. |
| Frontend framework | React + Vite | Fast development and strong fit for interactive dashboards. |
| Styling | Tailwind CSS | Consistent responsive layout and design tokens. |
| UI components | shadcn/ui or equivalent | Accessible, reusable buttons, dialogs, cards, tabs and forms. |
| Charts | Recharts (optional) | Category score and severity summaries. |
| Backend language | Python 3.12 (recommended) | AI ecosystem, image processing and browser tooling compatibility. |
| API framework | FastAPI | Typed endpoints, validation and API documentation. |
| AI provider | Groq vision API candidate; Gemini fallback candidate | Provider choice must be confirmed with an account-level image + JSON test. |
| Validation | Pydantic | Validate and normalize model responses. |
| Browser capture | Playwright | Render pages at controlled viewport sizes and collect browser-based evidence. |
| Accessibility checks | axe-core plus browser measurements | Check objective issues that screenshots cannot prove. |
| Database | SQLite for MVP | Simple local persistence; migrate to PostgreSQL only if deployment/team needs require it. |
| Image processing | Pillow | Validate dimensions, resize and normalize image formats. |
| Testing | pytest; frontend test tooling as needed | Unit and integration tests. |
| Version control | Git + GitHub | History, collaboration and portfolio evidence. |

Keep provider calls behind one internal service interface so the model can be changed without rewriting the API or frontend. Do not put API keys in browser code. Pin tested dependency versions in the project environment.

---

## 6. Model Provider Decision & Availability Test

Recommended starting candidate: **Groq vision API** using a currently documented vision-capable model. Its official documentation lists image input and JSON mode for `qwen/qwen3.8-27b`. Gemini is a reasonable alternative, but model availability, free-tier eligibility, quotas and prices vary by model and account. Verify current access before committing.
Links: [Groq vision docs](https://console.groq.com/docs/vision) · [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)

**Provider acceptance checklist**

1. Create an API key in the provider's official console and store it in backend `.env`.
2. Send one small JPG/PNG screenshot and a short UI/UX audit prompt.
3. Confirm the selected model accepts images in the chosen API request format.
4. Request JSON mode or structured output; validate the result with Pydantic.
5. Test timeout, rate-limit, malformed output and provider error handling.
6. Record latency, findings quality, token/cost information and applicable free-tier limits.
7. Choose a fallback only after a successful end-to-end test.

**Budget assumption:** development can start with a free tier if your account is eligible and limits suffice. Free access is not unlimited or guaranteed to remain available. Do not promise zero operating cost until the provider and hosting plans are verified.

---

## 7. Architecture & Data Flow

1. User uploads an image or submits a URL from the React interface.
2. FastAPI validates input, file size/type and request limits.
3. For URL mode, a separately controlled Playwright service captures the rendered page only after URL and network safety checks.
4. Image preprocessing normalizes the input and records dimensions/viewport metadata.
5. The vision service sends the screenshot and a versioned audit prompt to the selected model.
6. Pydantic validates the response; application logic normalizes categories, checks required fields, deduplicates obvious repeated findings, and computes scores.
7. SQLite stores audit metadata and findings. Uploaded files are stored outside the public frontend directory.
8. The frontend displays the report, allows sorting/filtering and retrieves previous audits.
9. Optional phase: objective browser checks, redesign suggestions, developer code suggestions and PDF export.

---

## 8. Scoring Method

Use a transparent heuristic, not an unsupported claim of objective UX quality. Each finding can have **impact (1-5)**, **confidence (1-5)**, and **reach (1-5)**.

```
Priority P = (Impact × Confidence × Reach / 125) × 100
```

This gives a 0-100 sorting score. Keep severity (Critical/High/Medium/Low) separate from the numeric priority.

For a category score, define a documented rubric and combine category scores with weights that sum to 1. Start with equal weights or justify alternative weights. Show category breakdowns and label the overall result **"heuristic audit score."** Do not claim it predicts conversions or user satisfaction.

---

## 9. Proposed JSON Finding Contract

A finding should use a stable, documented shape. Example fields:

| Field | Type / rule |
|---|---|
| `id` | Server-generated unique identifier. |
| `title` | Short, specific issue title. |
| `category` | One of the six defined categories. |
| `severity` | Critical, High, Medium, or Low. |
| `evidence` | What is actually visible; no invented measurements. |
| `impact` | Integer 1-5 with rubric. |
| `confidence` | Integer 1-5 with rubric. |
| `reach` | Integer 1-5, interpreted in context. |
| `recommendation` | Specific, actionable change. |
| `implementation` | Optional CSS/React/design-token suggestion. |
| `coordinates` | Optional normalized bounding box; omit when unreliable. |
| `limitations` | Checks requiring browser inspection or human review. |

---

## 10. Complete Folder Structure

```
pixelpilot-ai/
├── README.md
├── .gitignore
├── .env.example
├── docs/
│   ├── project-plan.md
│   ├── architecture.md
│   ├── api-contract.md
│   ├── test-plan.md
│   └── presentation-outline.md
├── frontend/
│   ├── package.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── public/
│   │   └── logo.svg
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── styles/
│       │   └── globals.css
│       ├── components/
│       │   ├── layout/        (AppShell, Sidebar, Topbar)
│       │   ├── upload/        (Dropzone, ImagePreview, UrlForm)
│       │   ├── audit/         (ScoreCard, CategoryBreakdown, FindingCard, FindingList)
│       │   ├── report/        (ReportHeader, LimitationsPanel, ExportActions)
│       │   └── ui/            (reusable controls)
│       ├── pages/
│       │   ├── DashboardPage.tsx
│       │   ├── NewAuditPage.tsx
│       │   ├── AuditReportPage.tsx
│       │   ├── HistoryPage.tsx
│       │   └── SettingsPage.tsx
│       ├── services/
│       │   └── api.ts
│       ├── types/
│       │   └── audit.ts
│       └── utils/
│           ├── formatters.ts
│           └── validation.ts
├── backend/
│   ├── pyproject.toml or requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── security.py
│   │   │   └── logging.py
│   │   ├── api/
│   │   │   ├── routes/
│   │   │   │   ├── health.py
│   │   │   │   ├── audits.py
│   │   │   │   └── findings.py
│   │   │   └── schemas/
│   │   │       ├── audit.py
│   │   │       └── finding.py
│   │   ├── models/
│   │   │   ├── audit.py
│   │   │   └── finding.py
│   │   ├── db/
│   │   │   ├── session.py
│   │   │   └── repository.py
│   │   └── services/
│   │       ├── vision.py
│   │       ├── prompts.py
│   │       ├── audit.py
│   │       ├── scoring.py
│   │       ├── image_processing.py
│   │       ├── capture.py
│   │       ├── accessibility.py
│   │       ├── redesign.py
│   │       └── report_export.py
│   ├── storage/
│   │   └── .gitkeep
│   └── tests/
│       ├── test_health.py
│       ├── test_schemas.py
│       ├── test_scoring.py
│       ├── test_upload.py
│       └── test_audit_api.py
└── sample-data/
    └── README.md
```

Build only the folders needed for the current phase. The structure is a target architecture, not a requirement to create every empty file on day one.

---

## 11. API Endpoint Plan

| Method & endpoint | Purpose | Phase |
|---|---|---|
| `GET /api/health` | Confirm backend is running and report provider/feature readiness. | MVP |
| `POST /api/audits/upload` | Upload and analyze a screenshot. | MVP |
| `GET /api/audits` | List saved audits. | MVP |
| `GET /api/audits/summary` | Dashboard counts and score summary. | MVP |
| `GET /api/audits/compare?base={id}&target={id}` | Compare two completed reports. | Implemented |
| `POST /api/competitors/capture` | Capture an authorized public competitor page and compare it with an owned analysis. | Implemented / guarded |
| `GET /api/audits/{audit_id}` | Retrieve a report and findings. | MVP |
| `DELETE /api/audits/{audit_id}` | Delete audit metadata and associated file safely. | MVP |
| `POST /api/audits/url` | Capture and audit a permitted public URL. | Phase 2 / guarded |
| `POST /api/audits/{audit_id}/redesign` | Generate and persist a redesign specification. | Phase 2 |
| `POST /api/audits/{audit_id}/findings/{finding_id}/code` | Generate and persist a CSS/React fix for one finding. | Phase 2 |
| `PATCH /api/findings/{finding_id}` | Update review/resolution state. | Implemented |
| `GET /api/audits/{audit_id}/export` | Export a PDF report with stored enrichments. | Phase 2 |

---

## 12. Timeline & Milestones

Recommended baseline: **20 calendar days** of planned work over approximately 3-4 weeks, assuming 2-4 focused hours on most days. If only 1-2 hours per day are available, plan for 4-6 weeks. Model access problems, URL-capture security, deployment and redesign previews can add time.

| Phase | Target days | Work | Acceptance milestone |
|---|---|---|---|
| 1. Setup & visual system | 1-2 | Repository, React/Vite, FastAPI, styles, navigation and mock report. | Frontend pages navigate; backend health check works. |
| 2. Upload & vision call | 3-5 | Image validation, preview, provider test, prompt, Pydantic schema. | A real screenshot produces a validated report. |
| 3. Scoring & persistence | 6-8 | Priority formula, category breakdown, SQLite, history. | Audit survives restart and can be reopened. |
| 4. URL capture & checks | 9-11 | Playwright, viewport capture, basic browser checks, URL safety. | Allowed public test URL is captured safely; failures are handled. |
| 5. Differentiators | 12-15 | Redesign specification, code suggestion, PDF export as time allows. | At least one polished advanced feature works. |
| 6. QA & submission | 16-20 | Test set, issue review, documentation, demo and presentation. | Stable demo, README, test results and limitations are ready. |

**Time estimates by scope**

| Scope | Estimated duration | Expected outcome |
|---|---|---|
| Minimal prototype | 7-10 days | Upload screenshot and show AI-generated structured findings; limited persistence and polish. |
| Recommended university MVP | 3-4 weeks | Polished interface, vision audit, validated output, scoring, history, tests and documentation. |
| MVP plus URL capture and redesign | 4-6 weeks | More complete product with guarded browser capture and selected advanced features. |
| Production-grade multi-user SaaS | 8+ weeks | Authentication, deployment hardening, monitoring, robust security, cost controls and more extensive testing. |

---

## 13. Build Order: Frontend and Backend

Recommended strategy: **vertical slices**. Do not finish the entire frontend and only then start the backend. First create the visual shell with mock data, then connect one complete user journey at a time.

1. Create Git repository, frontend and backend skeletons; add `.gitignore` and `.env.example`.
2. Build dashboard, upload form and report page using a fixed mock JSON report.
3. Agree on the TypeScript and Pydantic response contract before connecting the model.
4. Implement FastAPI health and upload endpoints, then test with a single screenshot.
5. Connect the React upload flow to the backend and show loading/error/success states.
6. Add SQLite persistence, history and retrieval.
7. Add priority scoring and test its formula independently.
8. Add URL capture only after image upload works; treat user URLs as untrusted input.
9. Add redesign/code suggestions and export after the core flow is stable.
10. Test the complete app from a clean setup and document exact run commands.

---

## 14. Testing & Evaluation Plan

Create a set of approximately 15-30 screenshots across ecommerce, portfolios, landing pages, dashboards and mobile layouts. For a subset, have a human reviewer record valid issues and severity judgments. Compare AI results with those references.

| Metric | How to evaluate |
|---|---|
| Finding precision | Share of AI findings that human reviewers judge valid. |
| Finding recall | Share of reference issues that AI identifies under a defined matching rule. |
| Severity agreement | Agreement between AI and reviewer severity levels. |
| Actionability | Reviewer rating of whether recommendations are specific and usable. |
| Schema validity | Percentage of outputs that pass Pydantic validation without repair. |
| Latency | Time from submitting an image to receiving a report. |
| Cost per audit | Measured API usage cost under the selected provider/account plan. |

Do not claim an accuracy target before testing. Report the actual findings, failures, and limitations. Use a fixed prompt version and record model/version information during evaluation.

---

## 15. Security, Privacy & Reliability

- Store API keys only in backend environment variables; never expose them to React.
- Validate uploaded image content, format, dimensions and size; set request and concurrency limits.
- For URL capture, defend against SSRF: block localhost/private networks/metadata endpoints, validate DNS and every redirect, restrict schemes and ports, and isolate the browser process.
- Do not execute generated code automatically. Treat model output as untrusted; show snippets for review.
- Keep uploaded files outside public static folders; define retention and deletion behavior.
- Handle provider timeouts, rate limits, malformed JSON and unavailable models gracefully.
- Avoid claims that visual analysis proves semantic accessibility, interaction behavior or conversion impact.
- Add logging without storing API keys or unnecessarily sensitive page content.

---

## 16. Demo Plan

1. Explain the problem and project architecture in under one minute.
2. Upload a screenshot with obvious but realistic design issues.
3. Show the AI summary and open the highest-priority finding.
4. Explain the evidence, score, confidence and recommended fix.
5. Show a redesign specification or developer code suggestion.
6. Show the audit history and an exported report if implemented.
7. Briefly present the evaluation method and limitations.

Keep a saved report and screenshot ready as a backup if the live model call fails.

---

## 17. Deliverables Checklist

- [x] Working source code in GitHub.
- [x] Responsive React frontend and FastAPI backend.
- [x] Image upload to validated AI report flow.
- [x] Documented scoring method and output schema.
- [x] SQLite audit history.
- [x] Tests and human-reviewed evaluation notes.
- [x] README with installation, environment variables and run commands.
- [x] Architecture diagram and API endpoint documentation.
- [x] Project report and demo script.
- [ ] Rendered presentation deck (`docs/presentation-outline.md` is the slide plan).
- [x] Known limitations and future enhancements section.

---

## 18. Risks & Mitigation

| Risk | Mitigation |
|---|---|
| Free model tier changes or becomes unavailable | Provider adapter, early account test, fallback candidate and mock responses for UI development. |
| AI hallucinates or duplicates issues | Evidence requirement, structured schema, prompt versioning, reviewer evaluation and deduplication. |
| URL capture creates a security risk | Restrict URL mode, SSRF protections, isolated browser and strict network allowlist/blocklist. |
| Scope becomes too large | Freeze MVP, finish screenshot flow first, move advanced features to Phase 2. |
| Model output is slow or fails | Loading/progress states, timeout, retry limits, cached demo report and graceful error messages. |
| Scoring appears falsely precise | Label scores as heuristic, show category breakdown and document formula. |
| Generated redesign does not fix reported issues | Map each redesign suggestion to selected findings and compare before/after with human review. |

---

## 19. Final Recommended Scope

For the best balance of technical value and completion risk, commit to:

1. A polished React/TypeScript dashboard.
2. Screenshot upload and vision-model audit.
3. Validated structured findings and transparent prioritization.
4. SQLite audit history.
5. One advanced differentiator — preferably redesign specifications plus developer-ready code suggestions.
6. A small human-reviewed evaluation set.

Add URL capture and PDF export only after the screenshot-to-report flow is reliable.

---

## 20. Official Provider References

- Groq vision documentation: https://console.groq.com/docs/vision
- Gemini API pricing and tier information: https://ai.google.dev/gemini-api/docs/pricing

Provider documentation and pricing are time-sensitive. Recheck the current model ID, image input support, JSON/structured output support, quotas, data-use terms and billing before deployment.
