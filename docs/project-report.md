# PixelPilot AI - Project report

**AI-powered UI/UX intelligence auditor**

Generative AI subject project · Final report · 2026-11-08

Repository: <https://github.com/Ashir786787/Pixel-plot-AI>

---

## Abstract

PixelPilot AI is a web application that turns a screenshot or a permitted public
URL into a structured, prioritised UI/UX review. A FastAPI backend validates the
input, renders public pages in headless Chromium when needed, sends the image to
a vision-capable language model behind a provider adapter, validates the model's
JSON with Pydantic, computes transparent heuristic scores, and stores the report
in SQLite. A React/TypeScript client renders the report, generates on-demand
redesign and code suggestions, tracks per-finding review state, and exports a
PDF.

The project deliberately separates model judgement from deterministic
computation: the model proposes findings, while validation, deduplication,
priority, category scores, persistence, and accessibility counting are code. On
a five-case synthetic fixture the live Groq `qwen/qwen3.8-27b` run completed all
five cases with 100% schema validity and 44.4% issue recall. On a five-case live
subset of the real-page set the same model completed four cases (one exhausted
its rate-limit retries) with 100% schema validity among completed outputs and
recalled 6 of 13 labelled issues (46.2%), or 6 of 10 (60%) among completed
cases. Those numbers describe small reviewed fixtures, not objective UX
accuracy. The report documents that limitation rather than hiding it.

## 1. Introduction

### 1.1 Problem

Manual interface review is time-consuming and inconsistent. Reviewers may miss
weak visual hierarchy, uneven spacing, long line lengths, inconsistent
components, low contrast, or competing calls to action. Students and small teams
often lack a structured first pass and a record of what changed between
iterations.

### 1.2 Proposed solution

PixelPilot AI accepts visual input and produces:

- a summary and an overall **heuristic** audit score,
- six category scores,
- prioritised findings with evidence, severity, confidence, impact, reach,
  recommendation, optional implementation hint, optional coordinates, and
  limitations,
- browser-derived accessibility results for URL captures,
- optional redesign and code enrichments,
- a persistent history, review workflow, and PDF export.

### 1.3 Scope boundaries

PixelPilot does not replace usability research, prove WCAG compliance, predict
conversions, edit live sites, crawl domains, or support multiple authenticated
users. These are stated in the product UI, README, and this report.

## 2. Objectives

1. Validate and normalise screenshot input safely.
2. Capture permitted public pages without exposing the host to SSRF.
3. Obtain structured findings from a vision model through a swappable adapter.
4. Validate model output and never trust it directly.
5. Compute transparent, reproducible scores.
6. Persist audits and make them retrievable and deletable.
7. Provide enrichments that turn findings into reviewable changes.
8. Evaluate the pipeline honestly on a small reviewed set.
9. Keep provider keys server-side and generated content inert.

## 3. System design

The full component and data-flow description is in `docs/architecture.md`. In
summary:

```mermaid
flowchart LR
    U[User] --> FE[React SPA]
    FE --> API[FastAPI]
    API --> IMG[Image validation]
    API --> GUARD[URL guard]
    GUARD --> CAP[Playwright capture]
    CAP --> AXE[axe-core]
    IMG --> VISION[Vision provider]
    CAP --> VISION
    VISION --> VALID[Pydantic validation]
    VALID --> SCORE[Scoring]
    SCORE --> DB[(SQLite)]
    SCORE --> FILES[(uploads)]
    API --> ASSIST[Redesign / code assistant]
    API --> PDF[PDF export]
    DB --> API
    API --> FE
```

### 3.1 Frontend

React 19, Vite, TypeScript, and Tailwind CSS. Five pages: Dashboard, New Audit,
Audit Report, History, Settings. The client talks only to the backend API; there
is no mock-data path in production code. It handles loading, progress, retry,
empty, not-found, and backend-unavailable states.

### 3.2 Backend

FastAPI with Pydantic v2 models. Routes are split into health, audits, and
findings. Dependencies inject settings, the database, the vision provider, the
design assistant, and the URL capturer, which keeps tests fast and deterministic.

### 3.3 Vision adapters

`VisionProvider` is a protocol. Three implementations exist:

- `MockVisionProvider`: offline, deterministic, covers all six categories.
- `GroqVisionProvider`: OpenAI-compatible chat completions with JSON mode and
  the verified `qwen/qwen3.8-27b` vision model.
- `GeminiVisionProvider`: Google `generateContent` through the same validated
  transport.

A shared JSON client handles request shape, timeouts, rate limits, malformed
output, and error mapping. The stored report records the provider label and
prompt version.

### 3.4 URL capture and URL safety

A fresh Chromium browser is created per capture. Every request - initial
navigation, redirects, and subresources - passes through `services/url_guard.py`
via `context.route`. Only `http`/`https`, allowed ports (80/443 by default), and
public addresses are reachable. Loopback, private, link-local, multicast, and
reserved targets are rejected. `URL_CAPTURE_ALLOW_PRIVATE=true` exists only for
local integration tests and must stay false in production.

After rendering, vendored axe-core 4.10.2 runs WCAG A/AA rules and returns a
bounded summary. Missing engine, timeout, or CSP failure produces
`status: "unavailable"` rather than failing the audit.

### 3.5 Enrichments and export

Redesign specifications and per-finding code suggestions are generated on demand
from the stored screenshot and report, validated, and persisted. A missing
screenshot returns 409. PDF export uses ReportLab and escapes every dynamic
string because ReportLab paragraphs parse a small XML dialect.

## 4. Data model

SQLite stores three tables:

- `audits`: id, name, created_at, input_type, status, score, counts, summary,
  source label, viewport, image URL/path, provider, prompt version,
  accessibility JSON, redesign JSON.
- `findings`: id, audit id, position, validated finding fields, priority,
  review status, review note, reviewed at.
- `code_suggestions`: composite key `(audit_id, finding_id)`, validated payload,
  generated at.

Every operation opens a short connection, enables foreign keys, and commits or
rolls back explicitly. Older schemas migrate forward on startup.

## 5. Validation and scoring

### 5.1 Input validation

- MIME and decoded format must be PNG or JPEG.
- Minimum 64×64; maximum 40 megapixels and 8 MB by default.
- EXIF rotation applied; transparency flattened onto white.
- Long edge resized to 2048 px; dense PNGs fall back to JPEG.
- Filenames reduced to safe basenames; uploads stored under UUID names outside
  the frontend bundle.

### 5.2 Model-output validation

- `VisionResponse` caps the finding list and length of every field.
- Category aliases are normalised; an unknown category rejects only that
  finding.
- Severity is case-normalised.
- Invalid coordinates are dropped; a malformed finding is dropped and the rest
  of the audit survives.
- Lists in text fields are joined rather than rejected.
- Duplicate titles within a category keep the highest-priority version.

### 5.3 Scoring

Priority:

```
priority = round(impact × confidence × reach / 125 × 100)
```

Each category starts at 100 and subtracts a severity-weighted,
priority-scaled penalty per finding. All six categories are averaged equally
into the overall **heuristic audit score**. Severity stays qualitative and
separate from priority.

The axe-core score is separate: `critical -18`, `serious -10`, `moderate -5`,
`minor -2`, clamped to 0-100. It is labelled heuristic and is not a compliance
result.

### 5.4 Review state

Findings default to `open`. Reviewers can set `acknowledged`, `resolved`, or
`ignored` with an optional note. `resolved` and `ignored` are excluded from
dashboard open and critical counts; `acknowledged` remains open work. A
status-only update preserves the note; `note: ""` clears it.

## 6. Security and privacy

| Boundary | Control |
|---|---|
| Provider credentials | Backend environment only; never sent to the browser. |
| URL input | Scheme, credential, DNS, address, port, and redirect validation on every request. |
| Browser isolation | Fresh Chromium per capture; JavaScript isolated from the host. |
| Uploads | UUID filenames, read-only mount, deletion with the audit. |
| Model output | Pydantic validation, dropped invalid fields, escaped PDF text. |
| Generated code | Displayed for review; never executed. |
| Errors | Stable statuses and non-sensitive messages; keys and page content are not logged. |

## 7. Evaluation

### 7.1 Method

The evaluation set has two manifests.

**Synthetic baseline.** Five deterministic screenshots produced by
`backend/evaluation/generate_cases.py`. Labels were written from the generator
source before the live run.

**Real-page snapshots.** Eleven public pages captured on 2026-11-08 at
1440×900, plus one 390×844 mobile capture. Sources include Hacker News,
Python.org, MDN, the Wikipedia portal and an article at two widths, GitHub,
Stack Overflow, BBC News, GOV.UK, and W3C. Labels were written before the model
ran from DOM measurements (font sizes, paragraph width, navigation density,
button-style variance, target sizes, horizontal overflow) and axe-core 4.10.2
WCAG A/AA results. Only visually observable issues are labelled; DOM-only
failures such as missing `alt` text are excluded because a vision model cannot
see them.

Both sets use the same matching rule: the same category plus at least one
keyword in the finding's title, evidence, recommendation, or implementation
hint. A finding cannot satisfy two reference issues. Unmatched model findings
are reported but are not automatically counted as wrong.

Metrics: issue recall, category recall, severity agreement among matched issues,
schema validity, model latency, and wall time. The two manifests are kept
separate so the deterministic baseline is not silently changed by live pages.

### 7.2 Recorded results

Mock provider (regression baseline):

- 5/5 cases completed, schema validity 100%.
- Issue recall 8/9 (88.9%), category recall 100%.
- Severity agreement 25%: the mock returns generic severities, so this checks
  the metric rather than model quality.

Groq `qwen/qwen3.8-27b` (recorded 2026-11-06, prompt `audit-prompt-v1`):

| Metric | Value |
|---|---|
| Cases completed | 5/5 |
| Reference issues | 9 |
| Recalled issues | 4 |
| Issue recall | 44.4% |
| Category recall | 70% |
| Severity agreement (matched) | 50% |
| Schema validity | 100% |
| Mean findings per case | 4.4 |
| Unmatched model findings | 18 |
| Mean model latency | 4.77 s |
| Mean wall time per case | 177 s |

Per case:

| Case | Recalled | Category recall | Findings |
|---|---|---|---|
| Low-contrast helper copy | 1/2 | 50% | 4 |
| Uneven card spacing | 2/2 | 100% | 5 |
| Inconsistent button treatments | 0/2 | 50% | 4 |
| Unreadable line length | 1/1 | 100% | 5 |
| Cluttered navigation and CTAs | 0/2 | 50% | 4 |

The high wall time is dominated by free-tier quota waits, not model speed. The
app maps rate limits to a retryable 503 with `Retry-After`; the harness waits and
retries.

Groq `qwen/qwen3.8-27b` on a five-case real-page subset (recorded 2026-11-08,
same prompt):

| Metric | Value |
|---|---|
| Cases attempted / completed | 5 / 4 |
| Reference issues | 13 |
| Recalled issues | 6 |
| Issue recall (attempted subset) | 46.2% |
| Issue recall (completed cases) | 60% (6/10) |
| Category recall (attempted subset) | 63.3% |
| Category recall (completed cases) | 80% (8/10) |
| Severity agreement (matched) | 50% |
| Schema validity (completed) | 100% |
| Mean findings per completed case | 3.0 |
| Unmatched model findings | 9 |
| Mean model latency | 3.07 s |
| Mean wall time per case | 73.1 s (max 212 s) |

Per case:

| Case | Recalled | Category recall | Findings | Outcome |
|---|---|---|---|---|
| Hacker News front page | 2/2 | 100% | 3 | completed |
| Python.org homepage | 2/3 | 100% | 5 | completed |
| MDN Web Docs homepage | 1/2 | 50% | 4 | completed |
| Wikipedia article (desktop) | 0/3 | 0% | 0 | rate-limit failure |
| Wikipedia article (mobile) | 1/3 | 67% | 3 | completed |

The failed case is counted in the subset recall so the headline number is not
inflated by a provider outage. It exhausted three rate-limit retries after
212 s and is recorded as an error rather than a zero-quality audit.

### 7.3 Interpretation

- Schema validity is strong: the pipeline accepted every completed output in
  both live runs.
- Recall is moderate on both reviewed sets, including real pages. The model
  often noticed the right problem under a different category or wording, which
  the strict category rule counts as a miss. That is a real product limitation
  because scoring depends on categories.
- Nine unmatched findings in the real subset cannot be called false positives
  without human adjudication, so **precision is not reported**.
- Keyword matching is lenient enough to credit a related observation. For
  example, the mobile overflow label matched a finding about a crowded top
  navigation bar. Recall is therefore agreement with the labels, not proof that
  the model identified the exact defect.
- Actionability was not rated by reviewers.
- The reviewed set is small and single-reviewer. It now includes one mobile
  snapshot, but the live subset covers only five real cases.

## 8. Testing and quality

- **130 backend tests** cover upload validation, image processing, schemas,
  scoring, provider transport, URL guard, live Chromium capture, accessibility
  summarisation, persistence, enrichments, PDF export, review state, and the
  evaluation harness.
- **Frontend:** `npm run lint` and `npm run build` (TypeScript + Vite) are clean.
- **Live smoke:** `evaluation/live_smoke.py` passed 51/51 HTTP checks against the
  Groq-backed server, covering upload, report retrieval, history, redesign, code
  suggestion, review PATCH, PDF export, URL capture with axe-core, SSRF
  rejection, and cleanup. See
  `backend/evaluation/results/live-smoke-groq-2026-11-09.json`.
- **Not covered:** frontend unit tests, CI, load/concurrency, authentication,
  and token-cost accounting.

See `docs/test-plan.md` for the per-module breakdown and the manual checklist.

## 9. Limitations

1. The 16-case set mixes five synthetic fixtures with eleven dated real-page
   snapshots; it is not a representative sample of products or mobile layouts.
2. One reviewer wrote the labels; there is no inter-rater agreement estimate.
3. Keyword-and-category matching is narrower than semantic review.
4. Precision and actionability are not measured.
5. A screenshot cannot demonstrate keyboard, focus, hover, responsive, or
   screen-reader behaviour.
6. axe-core covers only a subset of accessibility requirements and cannot prove
   compliance.
7. Scores are heuristic and must not be presented as objective UX quality or
   conversion prediction.
8. The app is single-user, local, and unauthenticated; SQLite and local file
   storage are deliberate constraints.
9. Free-tier rate limits make a clean live run timing-dependent.
10. No cost tracking; provider/model and latency are recorded, not token spend.

## 10. Future work

1. Add multiple independent reviewers and a held-out split to the 16-case set,
   then report precision, recall, severity agreement, and actionability with
   disagreement.
2. Add frontend component and flow tests plus a clean-setup CI workflow.
3. Add authentication, ownership, managed persistence, egress rules, and
   monitoring for a deployable version.
4. Record token usage and cost per audit.
5. Evaluate redesign and code suggestions against the findings they claim to fix.
6. Add mobile viewport capture and responsive comparison.

## 11. Conclusion

PixelPilot AI delivers a complete vertical slice: validated input, guarded
capture, a swappable vision provider, strict output validation, deterministic
scoring, persistence, enrichments, review state, and export, with 130 backend
tests and an honest evaluation harness. Its main weakness is evaluation depth,
not missing plumbing. The project demonstrates that a GenAI feature is most
credible when the model is one component inside a validated, testable system,
and when the report states what the evidence does and does not support.

## 12. References

- Groq vision documentation: <https://console.groq.com/docs/vision>
- Gemini API pricing and tiers: <https://ai.google.dev/gemini-api/docs/pricing>
- axe-core: <https://github.com/dequelabs/axe-core>
- Playwright: <https://playwright.dev/>
- FastAPI: <https://fastapi.tiangolo.com/>
- Pydantic: <https://docs.pydantic.dev/>
- ReportLab: <https://www.reportlab.com/documentation/>

## Appendix A - Reproduce the results

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock

# Live Groq run; needs GROQ_API_KEY and free-tier spacing
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider groq --min-retry-wait 70 --max-retry-wait 90 `
  --transient-retries 2 --delay 20 --max-completion-tokens 2048

# Live HTTP smoke test of the running API (start uvicorn first)
.\.venv\Scripts\python.exe evaluation\live_smoke.py --pace 70
```

## Appendix B - Metric definitions

| Metric | Definition |
|---|---|
| Issue recall | Matched reference issues / total reference issues. |
| Category recall | Expected categories present / expected categories. |
| Severity agreement | Matched issues with identical severity / matched issues. |
| Schema validity | Completed outputs needing no per-finding repair / completed outputs. |
| Model latency | Successful provider request duration, excluding harness waits. |
| Wall time | Total harness time per case, including quota waits. |
