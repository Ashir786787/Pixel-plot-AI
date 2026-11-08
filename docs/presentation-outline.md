# PixelPilot AI - Presentation outline and demo script

Target length: 8-10 minutes plus questions. The outline is a rendering guide:
one heading per slide, with the point to make, not a script to read verbatim.

## Slide plan

### Slide 1 - Title

**PixelPilot AI** - See the issues. Know the next move.

- AI-powered UI/UX intelligence auditor.
- Your name, course, date.
- One-line promise: screenshot or public URL in, evidence-linked review out.

### Slide 2 - The problem

- Manual interface review is slow and inconsistent.
- Reviewers miss hierarchy, spacing, readability, consistency, contrast, and
  competing actions.
- Students and small teams lack a structured first pass and a record of change.
- Existing chat tools return prose, not a validated, prioritised report.

Visual: a cluttered page with three equal-weight CTAs.

### Slide 3 - What PixelPilot does

- Upload a screenshot or submit a permitted public URL.
- Get a summary, heuristic score, six category scores, and ranked findings.
- Each finding has evidence, severity, confidence, impact, reach, and a fix.
- Add redesign specs, code suggestions, review state, and a PDF.

Visual: report page with score cards and finding cards.

### Slide 4 - Users and honest promise

- Frontend developers, UI/UX students, small teams.
- It is a first pass, not usability research.
- Scores are heuristic; screenshots cannot prove WCAG compliance or conversion.
- The report states limitations next to the claims.

### Slide 5 - Architecture

Show the flow diagram from `docs/architecture.md`:

`React -> FastAPI -> validation / URL guard -> vision provider -> Pydantic ->
scoring -> SQLite -> report`.

Call out three boundaries:

1. Keys stay on the server.
2. Every URL request passes the guard.
3. Model output is untrusted until validated.

### Slide 6 - The vertical slice

Walk one request end to end:

1. Validate MIME, bytes, pixels, EXIF, alpha, size.
2. Normalise and send with a versioned prompt.
3. Validate JSON; drop bad coordinates and malformed findings individually.
4. Deduplicate, score, rank.
5. Persist the row and the UUID screenshot.
6. Return camelCase JSON to the typed React client.

Point: the model is one component, not the system.

### Slide 7 - Trust boundaries

- Provider output can be wrong, partial, or malformed.
- Category aliases are normalised; unknown categories reject one finding only.
- Invalid coordinates are dropped, not fatal.
- Generated code is shown, never executed.
- PDF text is escaped before ReportLab parses it.
- Errors map to 400/404/409/413/415/422/502/503/504 with useful messages.

### Slide 8 - Scoring you can audit

```
priority = round(impact × confidence × reach / 125 × 100)
```

- Severity stays qualitative and separate.
- Category scores subtract a severity-weighted, priority-scaled penalty from 100.
- Six categories average equally into a heuristic audit score.
- axe-core score is separate and also heuristic.

Point: no hidden model-computed score.

### Slide 9 - Guarded URL capture

- Fresh headless Chromium per capture.
- Guard on initial navigation, redirects, and every subresource.
- http/https only, ports 80/443 by default, public addresses only.
- Blocks loopback, private, link-local, multicast, reserved.
- axe-core 4.10.2 runs after render; failures degrade to `unavailable`.

Visual: blocked-target table from `docs/test-plan.md`.

### Slide 10 - From finding to action

- Redesign spec: concept, tokens, targeted changes, verification steps.
- Per-finding CSS/React suggestion, copyable and persisted.
- Review workflow: open, acknowledged, resolved, ignored, with notes.
- Dashboard counts exclude resolved and ignored work.
- PDF export includes findings, accessibility, redesign, and code.

Visual: before/after although the product generates a specification, not a
rendered redesign. Say so.

### Slide 11 - How it was evaluated

- Sixteen reviewed cases: five deterministic synthetic screenshots plus eleven
  real public pages captured on 2026-11-08.
- Synthetic labels came from the generator source; real labels came from DOM
  measurements and axe-core before any model run. Only visually observable
  issues were labelled.
- Matching: same category plus at least one keyword; one finding per issue.
- Metrics: recall, category recall, severity agreement, schema validity,
  latency, wall time.
- Mock run is the regression baseline; the synthetic and real manifests stay
  separate.

### Slide 12 - Results, including the uncomfortable part

| Metric | Synthetic (5) | Real subset (5) |
|---|---|---|
| Completed | 5/5 | 4/5 |
| Issue recall | 4/9 (44.4%) | 6/13 (46.2%)* |
| Category recall | 70% | 63.3% |
| Severity agreement | 50% | 50% |
| Schema validity | 100% | 100% |

\*6/10 (60%) among the four completed cases. One desktop Wikipedia capture
exhausted its rate-limit retries and is counted as a miss, not dropped.

Say clearly: the model often found the right problem under a different category,
which the strict rule counts as a miss. The unmatched findings are **not** called
false positives because no human adjudicated them. Precision and actionability
are not claimed. Keyword matching is lenient: a mobile-overflow label was
credited to a finding about crowded navigation.

### Slide 13 - Limitations

- Sixteen cases, one reviewer, and a dated real-page snapshot rather than a
  representative sample.
- Keyword-category matching is narrow.
- No precision or actionability ratings.
- Screenshots cannot show keyboard, focus, hover, responsive, or screen-reader
  behaviour.
- axe-core covers a subset and is not a compliance result.
- Single-user local app; no auth or cost tracking yet.

### Slide 14 - Engineering quality

- 130 backend tests across 14 modules.
- Real Chromium capture test included.
- Frontend lint and TypeScript build clean.
- Deterministic mock provider makes the whole app testable offline.
- Known gap: no frontend unit tests and no CI yet.

### Slide 15 - What is next

- Real-product evaluation with several reviewers; precision and actionability.
- Frontend tests and CI.
- Authentication, managed database, deployment hardening.
- Token-cost tracking.
- Before/after evaluation of redesign suggestions.

### Slide 16 - Conclusion

- A complete, validated GenAI vertical slice - not a chat wrapper.
- The model is contained by schemas, deterministic scoring, and security checks.
- The evaluation is small but honest, and the limitations are visible in the
  product, not buried in an appendix.

Close with the repository URL and a saved report.

## Demo script (about 5 minutes)

Run the backend with the mock provider for the live demo so it cannot fail on a
key or quota. Show the recorded Groq result for quality discussion.

### Setup before the session

```powershell
# Terminal 1
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload

# Terminal 2
cd frontend
npm run dev
```

- Open `http://localhost:5173`.
- Have one clean screenshot ready with an obvious hierarchy or contrast problem.
- Keep a completed audit and a downloaded PDF open in another tab as backup.
- Confirm `VISION_PROVIDER=mock` and that URL capture is enabled if you plan to
  show it.

### Walkthrough

1. **Dashboard (20 s).** Point at totals and the New Audit action. Say counts
   exclude resolved and ignored findings.
2. **New Audit (20 s).** Show screenshot and URL modes, viewport options, and the
   privacy note.
3. **Upload (40 s).** Choose the prepared screenshot, submit, and narrate the
   pipeline while the progress state is visible. Do not apologise for the wait;
   explain validation and provider timeout mapping.
4. **Report (90 s).** Start at the heuristic score and category breakdown. Open
   the top finding and read the evidence and recommendation. Point out severity
   versus priority.
5. **Enrichment (50 s).** Generate a redesign or a code suggestion. Show that it
   is persisted and copyable, and say it is never executed.
6. **Review state (30 s).** Mark a finding resolved, add a note, and return to the
   dashboard to show the count change.
7. **URL capture (40 s, optional).** Capture a permitted public page, then show
   the accessibility summary and the `unavailable` fallback explanation.
8. **Export (20 s).** Download the PDF and open it.
9. **Evaluation (40 s).** Show the results slide and state recall, schema
   validity, and the limitations without overselling.
10. **Close (20 s).** One sentence on the architecture and one on future work.

## Backup plan

| Failure | Fallback |
|---|---|
| Model key or quota fails | `VISION_PROVIDER=mock`; say the mock is the offline regression provider. |
| Chromium missing | Skip URL mode; show the recorded accessibility summary in an existing report. |
| Backend offline | Use the saved report tab and the exported PDF; explain the error-state design. |
| Frontend build issue | Show the repository screenshots and the recorded evaluation Markdown. |
| Network blocked | Everything except a live URL capture works locally; use the mock. |

Never debug live during the demo. Switch to the saved artifact and continue.

## Anticipated questions

**Is the score objective?** No. It is a deterministic heuristic for ranking. The
formula is documented and the UI labels it heuristic.

**Why is recall around 45%?** The strict rule requires the same category. The
model often described the right problem under another category. That is a real
limitation for category-based scoring, not a scoring bug. On the real subset the
figure is 46.2% over the attempted set and 60% among completed cases.

**Why not report precision?** Extra findings were not adjudicated by a human, so
calling them false positives would be unsupported.

**Why Groq?** It offered a documented vision model with JSON mode on a free tier.
Gemini is implemented as a fallback behind the same adapter.

**How do you stop SSRF?** Every browser request goes through the guard: scheme,
credentials, DNS, address class, port, and redirects. A fresh browser is used per
capture, and private targets are blocked unless a test-only flag is set.

**Does axe-core prove accessibility?** No. It covers a subset of WCAG A/AA rules
and cannot replace manual and assistive-technology testing.

**Why SQLite?** It is a zero-setup single-user academic build. The repository
layer isolates persistence so a managed database can replace it.

**What would you do with two more weeks?** Real screenshots with multiple
reviewers, precision and actionability, frontend tests, CI, and before/after
verification of redesign suggestions.

## Slide asset checklist

- [ ] Title slide with product name and tagline.
- [ ] One cluttered "before" screenshot.
- [ ] Dashboard and report screenshots.
- [ ] Architecture diagram exported from `docs/architecture.md`.
- [ ] Scoring formula as a large, readable block.
- [ ] Evaluation results table from `docs/project-report.md`.
- [ ] Limitations slide that is readable, not buried.
- [ ] Repository URL and QR code (optional).
