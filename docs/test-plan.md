# PixelPilot AI - Test plan

This plan describes how the repository is verified today, what each automated
module protects, and which checks are still manual. It is deliberately explicit
about gaps: there is no frontend unit-test suite and no CI pipeline yet.

## 1. How to run the checks

```powershell
# Backend: 169 tests
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Backend with a real Chromium capture (included in the 169)
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe -m pytest -q tests\test_url_capture_live.py

# Frontend
cd frontend
npm run lint
npm run build
```

`pytest` uses `create_app` from `app.application` with a temporary SQLite
database, a temporary upload directory, and injected fake or mock providers.
No test calls a paid model API by default.

## 2. Automated backend coverage

| Module | Tests | What it protects |
|---|---:|---|
| `test_accessibility.py` | 5 | Vendored axe bundle presence, impact counting, node and rule bounds, unusable payloads, missing-engine reporting. |
| `test_audit_api.py` | 11 | Upload persistence, static image serving, listing, dashboard summary, deletion of row and file, missing/oversized/tiny/non-image rejection, 404s, no persistence after provider failure. |
| `test_auth.py` | 15 | First-run setup, login/logout, signup switches, session cookies, member/admin roles, per-user audit and image ownership, account password/delete flows, legacy-database migration. |
| `test_chat.py` | 5 | Per-account transcript persistence, bounded report context, ownership checks, clear-conversation, and offline mock replies. |
| `test_comparison.py` | 5 | Heuristic score deltas, persistent/new findings, input-type and viewport notes, prompt-version notes, and incomplete-audit handling. |
| `test_competitors_api.py` | 10 | Authorization confirmation, owned completed baseline, guarded capture reuse, competitor naming, stored audit ownership, and member isolation. |
| `test_enrichments_api.py` | 14 | Redesign generation/persistence, code upsert, unknown audit/finding 404s, missing screenshot 409, provider error mapping, PDF attachment and content, health capabilities, schema migration. |
| `test_evaluation.py` | 11 | Manifest images/labels for both synthetic and real sets, category-and-keyword matching, one-match-per-issue, wrong-category misses, aggregate math, end-to-end mock run, markdown limitations, missing image rejection, deterministic fixtures, provider tuning isolation. |
| `test_findings_api.py` | 7 | Review-state persistence, status-only note preservation, resolved/ignored leaving dashboard counts, reopening, unknown finding 404, invalid status and overlong note 422. |
| `test_health.py` | 6 | Health payload, admin-only provider details, cross-platform filename sanitisation, and CORS for local dev origins (any port), remote-origin rejection, and PATCH preflight. |
| `test_image_processing.py` | 10 | PNG flattening, JPEG preservation, aspect-ratio resize, non-image/format/tiny/empty rejection, byte and pixel limits, filename sanitisation. |
| `test_llm.py` | 7 | Gemini image request shape, fenced JSON tolerance, error mapping, missing content, missing key, timeout mapping, adapter selection. |
| `test_schemas.py` | 6 | Category/severity normalisation, unknown category rejection, metric bounds, dropped coordinates, list-to-text joining, camelCase contract. |
| `test_scoring.py` | 8 | Priority formula, empty categories at 100, severity-weighted penalties, category labels/counts, dedupe behaviour, ranking order. |
| `test_url_capture_api.py` | 18 | URL report creation, name fallback, captured dimensions, capture error-to-status mapping, disabled mode, payload validation, provider failure cleanup, viewport parsing, naming helpers. |
| `test_url_capture_live.py` | 2 | Real Chromium capture of a local page and default blocking of private targets. |
| `test_url_guard.py` | 18 | Public URL normalisation, port handling, localhost/private/reserved/mixed DNS rejection, scheme and credential rejection, control characters, DNS failure, test-only private escape hatch. |
| `test_vision.py` | 11 | JSON fence extraction, Groq request/response shape, missing key, 401, rate limit, 5xx, invalid finding payload, partial finding drop, mock category coverage, provider factory validation. |
| **Total** | **169** | |

## 3. What the tests guarantee

### Input handling

- Browser-supplied MIME types and file extensions are not trusted.
- PNG and JPEG are the only accepted formats; four other invalid cases are
  rejected with the documented statuses (400/413/415).
- EXIF orientation, transparency flattening, and bounded resizing run before any
  provider call.
- Filenames are reduced to safe basenames on Windows and POSIX.

### Model output

- All provider findings pass through Pydantic.
- Unknown categories are normalised or reject only the offending finding.
- Invalid coordinates are dropped rather than failing the report.
- A malformed finding is dropped and the rest of the audit survives.
- Response serialisation is camelCase, matching the TypeScript contract.

### Scoring

- `round(impact * confidence * reach / 125 * 100)` is asserted directly.
- Category penalties and the equal-weight overall average are deterministic.
- Duplicate titles keep the highest-priority version within a category.

### URL safety

- `http`/`https` only; credentials, control characters, empty and overlong URLs
  are rejected.
- Loopback, private, link-local, multicast, and reserved addresses are rejected,
  including a single private address in a mixed DNS answer.
- The guard is exercised on the initial URL and inside the live Chromium
  capture; `URL_CAPTURE_ALLOW_PRIVATE=true` is the only escape hatch.
- A fresh browser is created per capture and all requests route through the
  guard.

### Persistence and lifecycle

- Reports survive a new request and are retrievable by id.
- Uploaded images are served read-only and deleted with the audit.
- Provider failure leaves neither a row nor a file.
- Older database schemas migrate forward.
- Enrichments require a stored screenshot (409) and persist per audit/finding.
- Review state persists and dashboard counts exclude `resolved`/`ignored`.

### Error mapping

Tests assert the HTTP statuses documented in `docs/api-contract.md`: 400 for bad
input, 404 for unknown ids, 409 for a missing screenshot, 413/415 for upload
problems, 422 for schema failures, and 502/503/504 for provider and capture
failures, including `Retry-After` on rate limits.

## 4. Frontend verification

Automated frontend tests are **not implemented**. The current gate is:

```powershell
cd frontend
npm run lint
npm run build
```

Lint uses the project ESLint configuration; build runs `tsc -b` and Vite, so
type errors and broken imports fail the build.

The following flows were verified manually and should be re-checked before a
demo:

| Flow | Expected result |
|---|---|
| Dashboard with no audits | Empty state, zeroed cards, New Audit call to action. |
| Upload PNG/JPEG | Progress state, then a report with score, categories, findings, and the real screenshot. |
| Upload unsupported file | Inline error with a retry path; no navigation away. |
| URL capture | Report with the captured screenshot and accessibility summary. |
| Blocked/private URL | 400 message shown, no crash. |
| Backend offline | Retryable "backend unavailable" state. |
| History search/filter | Matching rows; reopening loads the stored report. |
| Delete audit | Row disappears, dashboard counts update. |
| Redesign / code suggestion | Loading state, persisted result, copy button. |
| Review status change | Badge updates, note saves, dashboard open/critical counts change. |
| PDF export | Downloaded file opens and includes the current report. |
| Unknown audit URL | Not-found state, not a blank page. |

## 5. Evaluation verification

The evaluation harness is itself tested (`test_evaluation.py`) and has a
recorded mock baseline and a recorded Groq run.

```powershell
cd backend
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider mock --manifest evaluation\cases\real\manifest.json `
  --name mock-real-captures
```

| Check | Expected |
|---|---|
| Synthetic mock run | 5/5 cases, schema validity 100%, recall 8/9. |
| Real-page mock run | 11/11 cases load and complete; the mock is a harness check, not quality evidence. |
| Real-page Groq subset | 4/5 completed; issue recall 6/13 (46.2%) over the attempted subset, 6/10 among completed; schema validity 100%. |
| Matching rule | Same category plus at least one keyword; one finding cannot satisfy two issues. |
| Real labels | Every case has a source, viewport, evidence, and at least one visually observable issue. |
| Result files | JSON and Markdown written without keys, prompts, or raw screenshots. |
| Limitations | Markdown states fixture provenance, single reviewer, and no precision/actionability claim. |
| Live smoke test | `evaluation/live_smoke.py` passes against a running server with the configured provider. |

The pytest suite mocks the provider at the HTTP boundary. The live smoke test
covers the real network and browser path end to end: upload, report retrieval,
history, redesign, code suggestion, review PATCH, PDF export, URL capture with
axe-core, SSRF rejection, and deletion. It removes the audits it creates.
The recorded run on 2026-11-09 passed **51/51 checks** with Groq; the result is
`backend/evaluation/results/live-smoke-groq-2026-11-09.json`.

Recorded synthetic live metrics must match
`backend/evaluation/results/groq-qwen-qwen3.8-27b.md`: 5/5 completed, issue
recall 4/9 (44.4%), category recall 70%, severity agreement 50%, schema
validity 100%, mean model latency 4.77 s, mean wall time 177 s. The real-page
subset has its own recorded file,
`backend/evaluation/results/groq-real-captures-subset.md`: 4/5 completed, issue
recall 6/13 (46.2%) counting the failed case as misses, 6/10 (60%) among
completed cases, category recall 63.3%, severity agreement 50%, schema validity
100%. The failed case is a free-tier rate-limit error and is reported, not
silently dropped.

## 6. Known gaps

1. **No frontend automated tests.** Components, API error states, and review
   updates rely on manual checks and TypeScript.
2. **No CI workflow.** Checks are run locally before commits.
3. **Evaluation set is still single-reviewer.** Sixteen cases now exist (five
   synthetic plus eleven real snapshots), but there is no inter-rater agreement,
   held-out split, or representative sampling.
4. **No precision or actionability ratings.** Unmatched findings are reported
   but not judged.
5. **No load, concurrency, or cost tests.** The app is single-user and records
   latency, not token cost.
6. **No authentication tests.** There is no auth layer yet.
7. **One live browser test depends on the Chromium binary.** It is skipped or
   fails with a clear message when the binary is missing; the rest of the suite
   still runs.
8. **Provider integration is mocked at the HTTP boundary.** Real Groq/Gemini
   behaviour is covered by the recorded evaluation run, not by unit tests.

## 7. Release checklist

- [ ] `pytest -q` reports 169 passed.
- [ ] `npm run lint` and `npm run build` are clean.
- [ ] `evaluation\live_smoke.py` passes against the running API.
- [ ] `.env` is not committed; `VISION_PROVIDER` is intentional.
- [ ] `URL_CAPTURE_ALLOW_PRIVATE` is false outside local integration tests.
- [ ] Recorded evaluation results match the README and `docs/project-report.md`.
- [ ] Manual frontend checklist above passes.
- [ ] `docs/` deliverables are current.
- [ ] Known limitations are visible in the README and report.
