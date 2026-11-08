# PixelPilot AI - Project plan

Status: delivered MVP plus selected Phase 2 features. Last reviewed
2026-11-08.

This file records the plan the project was built against and how the delivered
repository maps to it. The original long-form planning baseline remains in
`README.md`; `docs/project-report.md` reports results.

## 1. Problem and goal

Manual interface review is slow and inconsistent. Developers and designers can
miss weak hierarchy, uneven spacing, readability problems, and visible
accessibility barriers. PixelPilot AI makes a first-pass review faster and more
structured by combining a multimodal model with deterministic validation,
scoring, persistence, and browser-derived checks.

**Goal:** a credible GenAI product - not a chat wrapper - that turns a
screenshot or a permitted public URL into evidence-linked, prioritised,
actionable UI/UX feedback, with honest limitations.

**Non-goals:** replacing usability research, proving WCAG compliance from a
screenshot, predicting conversions, editing live sites, crawling domains, or
multi-user billing.

## 2. Target users

- Frontend developers who want a structured second opinion.
- UI/UX students and designers who need a fast first-pass review.
- Small teams documenting issues and comparing iterations.

## 3. Scope

### MVP (delivered)

- React/TypeScript dashboard, upload, report, history, and settings pages.
- PNG/JPEG validation, preview, EXIF handling, alpha flattening, resize.
- Backend-only vision provider calls with a versioned prompt.
- Six categories, validated findings, transparent priority and category scores.
- SQLite persistence, dashboard summary, retrieval, deletion.
- Loading, progress, retry, empty, not-found, and backend-unavailable states.
- Backend test suite and setup documentation.

### Phase 2 (delivered)

- Guarded public URL capture with SSRF protection on navigation, redirects, and
  subresources.
- axe-core 4.10.2 accessibility summary on URL captures.
- On-demand redesign specifications.
- Per-finding CSS/React suggestions.
- Per-finding review state with a PATCH endpoint.
- PDF report export.
- Groq and Gemini adapters plus an offline deterministic mock.
- Evaluation harness with five synthetic fixtures and eleven dated real-page
  snapshots (16 cases total), plus recorded results.

### Explicitly deferred

- Multi-reviewer calibration, precision, actionability ratings, and a held-out
  split for the real-page set.
- Frontend automated tests and CI.
- Authentication, ownership, deployment hardening, managed database.
- Token-cost tracking.
- Presentation deck, final report, and demo script (this `docs/` set is the
  written equivalent and the basis for slides).

## 4. Milestones and delivery

| Phase | Planned work | Planned days | Delivered |
|---|---|---|---|
| 1. Setup and visual system | Repository, React/Vite, FastAPI, styles, navigation. | 1-2 | Yes. App shell, five pages, Tailwind design tokens. |
| 2. Upload and vision call | Image validation, preview, provider test, prompt, Pydantic schema. | 3-5 | Yes. Mock, Groq, and Gemini providers behind one adapter. |
| 3. Scoring and persistence | Priority formula, category breakdown, SQLite, history. | 6-8 | Yes. Deterministic scoring, migrations, dashboard aggregates. |
| 4. URL capture and checks | Playwright, viewport capture, URL safety, basic checks. | 9-11 | Yes. Guard on every request, live Chromium test, axe-core. |
| 5. Differentiators | Redesign, code suggestion, PDF export. | 12-15 | Yes, all three, plus review state. |
| 6. QA and submission | Test set, issue review, docs, demo and presentation. | 16-20 | 130 automated tests, 16-case evaluation set, docs; frontend tests, CI, and rendered slides remain. |

The 20-day baseline assumed 2-4 focused hours on most days. URL safety and free
tier rate limits were the two largest sources of extra work.

## 5. Architecture decisions

| Decision | Rationale |
|---|---|
| FastAPI + Pydantic | Typed request/response contracts and automatic OpenAPI docs. |
| React + Vite + TypeScript | Fast iteration and a strict shared data contract. |
| Tailwind CSS | Consistent spacing, colour, and responsive behaviour without a large component dependency. |
| SQLite | Zero-setup local persistence for a single-user academic build. |
| Provider adapter (`VisionProvider`) | Swap mock/Groq/Gemini without touching routes or the frontend. |
| Versioned prompts | Reproducible evaluation and traceable stored reports. |
| Server-side scoring | Transparent, testable, and never delegated to the model. |
| Playwright + vendored axe-core | Real rendered evidence and no runtime CDN dependency. |
| Uploads outside the frontend bundle | Prevent accidental exposure and keep the build clean. |
| Heuristic labels everywhere | Avoid claiming objective UX accuracy or WCAG compliance. |

## 6. Risks and outcomes

| Risk | Mitigation | Outcome |
|---|---|---|
| Free tier changes or rate limits | Adapter, mock provider, retry/delay flags. | Encountered; harness waits and reports wall time honestly. |
| Hallucinated or duplicate findings | Evidence requirements, schema, dedupe, evaluation. | Partial; recall on the synthetic set is 44%, so this remains a limitation. |
| URL capture security | Guard on every request, port allowlist, fresh browser, private-address block. | Implemented and tested, including a live Chromium test. |
| Scope growth | MVP first, Phase 2 after the core flow. | All Phase 2 items delivered; evaluation depth deferred. |
| Slow or failing model | Loading states, timeouts, retries, stable error statuses. | Implemented; 502/503/504 mapping tested. |
| False precision in scores | Documented formula, category breakdown, "heuristic" labels. | Implemented in UI, docs, and PDF. |
| Redesign not fixing issues | Map changes to findings and verify manually. | Supported in the data model; no automated before/after metric. |

## 7. Deliverables

| Deliverable | Location | State |
|---|---|---|
| Working source code | GitHub `Ashir786787/Pixel-plot-AI` | Complete. |
| Responsive frontend | `frontend/` | Complete; lint and build clean. |
| FastAPI backend | `backend/` | Complete; 130 tests. |
| Documented scoring and schema | `README.md`, `docs/api-contract.md`, `docs/architecture.md` | Complete. |
| SQLite history | `backend/pixelpilot.db` (runtime) | Complete. |
| Tests and evaluation notes | `backend/tests/`, `backend/evaluation/` | Complete for the documented scope. |
| Installation and env docs | `README.md`, `.env.example` | Complete. |
| Architecture diagram and API docs | `docs/architecture.md`, `docs/api-contract.md` | Complete. |
| Project report, slides, demo script | `docs/project-report.md`, `docs/presentation-outline.md` | Complete as written outline; slides still need rendering. |
| Known limitations and future work | README, report, evaluation README | Complete. |

## 8. Next work

1. Record or render the presentation from `docs/presentation-outline.md`.
2. Add multi-reviewer labels and a held-out split to the real-page set, then
   report precision and actionability alongside recall.
3. Add frontend component tests and a clean-setup CI workflow.
4. Harden deployment: authentication, ownership, managed database, egress rules,
   monitoring, and token-cost tracking.
