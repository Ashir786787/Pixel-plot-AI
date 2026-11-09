# PixelPilot AI evaluation harness

This folder holds two evaluation sets for the vision audit pipeline. It is
deliberately honest about their size and provenance.

- **Synthetic baseline:** five screenshots with defects drawn into the images by
  `generate_cases.py`. Fully deterministic and used for the recorded runs.
- **Real-page snapshots:** eleven public pages captured on 2026-11-08, with
  labels written from DOM measurements and axe-core before the model ran. See
  `cases/real/README.md`.

Together the sets contain 16 cases. That is still below the plan's 15-30
real-product target, and the real set has one reviewer and no precision or
actionability ratings.

## What is measured

| Metric | Definition |
|---|---|
| Issue recall | Share of reviewed reference issues matched by a model finding. |
| Category recall | Share of expected categories present in the model output. |
| Severity agreement | Share of matched issues whose severity matches the label. |
| Schema validity | Share of completed outputs that needed no per-finding repair. |
| Model latency | Duration of the successful provider request (excluding harness retry waits). |
| Wall time | Total harness time for a case, including rate-limit and transient waits. |

Unmatched model findings are reported but are not automatically counted as
wrong. A model may notice a real problem that the reviewer did not label.

### Matching rule

A reference issue is recalled when an unused finding has the **same category**
and contains at least one label keyword in its title, evidence, recommendation,
or implementation hint. Matching is case-insensitive and deliberately lenient
about wording. A single finding cannot satisfy two reference issues. A category
mismatch is a miss even when the observation is semantically similar; this is
intentional because the product relies on the category labels for scoring.

## The case set

| Case | Deliberate defects |
|---|---|
| `low-contrast-helper` | Helper text is drawn in `#E2E8F0` on white; two identical primary buttons compete. |
| `cramped-spacing` | Repeated project cards use uneven vertical gaps, inconsistent offsets, and a dense activity feed. |
| `inconsistent-buttons` | Save, Cancel, and Delete use different radii, heights, fills, and borders; the destructive action sits beside Save. |
| `long-lines` | Body copy spans almost the full page width with no readable measure. |
| `cluttered-navigation` | Eight equal-weight navigation chips and three equally prominent calls to action compete. |

Labels live in `cases/manifest.json`. They were written from the generator
source before running the live model, and each label includes the category,
severity, and keywords used by the matcher.

### The real-page set

`cases/real/manifest.json` adds eleven real public pages captured on
2026-11-08: Hacker News, Python.org, MDN, the Wikipedia portal, a Wikipedia
article at desktop and mobile widths, GitHub, Stack Overflow, BBC News, GOV.UK,
and W3C. Labels were written from DOM measurements and axe-core results before
any model run. Only visually observable issues are labelled, so DOM-only
failures such as missing `alt` text are excluded.

The two manifests are kept separate: the synthetic set has a deterministic
baseline, while real pages are dated snapshots that change over time. Run the
real set explicitly:

```powershell
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider mock `
  --manifest evaluation\cases\real\manifest.json `
  --name mock-real-captures
```

See `cases/real/README.md` for the case list, evidence, refresh process, and
limitations.

## Running it

From `backend/`:

```powershell
# Regenerate the deterministic screenshots (not required, they are committed)
.\.venv\Scripts\python.exe evaluation\generate_cases.py

# Offline, deterministic baseline
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock

# Live Groq run. The free tier limits input tokens per minute, so spread out
# the cases and wait out 429 responses.
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider groq `
  --min-retry-wait 70 `
  --max-retry-wait 90 `
  --transient-retries 2 `
  --delay 20 `
  --max-completion-tokens 2048

# A subset, useful while iterating
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock --cases long-lines
```

The harness reads keys from the normal backend environment (`backend/.env` or
process variables). It never writes keys, prompts, or raw screenshots into the
result files. Results are written to `evaluation/results/` as JSON and Markdown.

Useful flags: `--retries` (rate-limit retries per case), `--transient-retries`
(provider/timeout/parse retries), `--max-completion-tokens` (lower values use
less of a tokens-per-minute budget), `--name` (output filename), and
`--output-dir`.

## Live end-to-end smoke test

`live_smoke.py` drives a running API over real HTTP with the configured
provider. It covers the vertical slice that pytest mocks: upload, validated
report retrieval, history and dashboard counts, redesign, per-finding code
suggestion, review-state PATCH, PDF export, URL capture with axe-core,
private-URL rejection, and deletion. It removes the audits it creates.

```powershell
# terminal 1
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000

# terminal 2
.\.venv\Scripts\python.exe evaluation\live_smoke.py
```

The script waits and retries on provider rate limits, so a full free-tier Groq
run takes several minutes. On that tier, add `--pace 70` to space the four
image requests out and avoid most 429 responses. To check the harness itself
without spending quota, start the server with `VISION_PROVIDER=mock`.
`--base-url`, `--fixture`, `--url`, `--result`, and `--pdf-output` are optional.
The script exits non-zero if any check fails.

## Recorded runs

### Mock provider (deterministic regression baseline)

- 5/5 cases completed, schema validity 100%.
- Issue recall 8/9 (88.9%), category recall 100%.
- Severity agreement 25%: the mock provider deliberately returns generic
  severities, so this is a check that the metric works, not a quality claim.

See `results/mock-deterministic-mock-v1.md`.

### Groq `qwen/qwen3.8-27b`

- 5/5 cases completed in the recorded run.
- Issue recall 4/9 (44.4%), category recall 70%, severity agreement 50% among
  matched issues.
- Schema validity 100% among completed outputs. Mean model latency was 4.77 s;
  mean wall time per case was 177 s because the free-tier quota waits dominate.
- One earlier live run hit the free-tier rate limit after all retries. That run
  is not the committed result; it is why the harness exposes retry and delay
  flags. Another earlier run produced a finding with a missing category; the
  validator now drops only that finding and records the repair instead of
  failing the whole audit.

See `results/groq-qwen-qwen3.8-27b.md` for per-case matches and model findings.

### Groq real-page subset (recorded 2026-11-08)

Five of the eleven real cases were run live with the same model and prompt:
Hacker News, Python.org, MDN, the desktop Wikipedia article, and the mobile
Wikipedia article.

- 4/5 cases completed. The desktop Wikipedia case exhausted its three
  rate-limit retries and is recorded as a failure, not a completed audit.
- Issue recall 6/13 (46.2%) across the attempted subset, counting the failed
  case's three reference issues as misses. Among the four completed cases the
  figure is 6/10 (60%).
- Category recall 63.3% across the subset, or 8/10 expected categories (80%)
  among completed cases. Severity agreement was 50% among matched issues and
  schema validity 100% among completed outputs.
- 9 unmatched findings, 3.0 findings per completed case, mean model latency
  3.07 s, and mean wall time 73.1 s (max 212 s, dominated by quota waits).

See `results/groq-real-captures-subset.md`. The subset was chosen to fit the free
tier, not as a held-out split. Keyword matching can still credit a related but
different observation, so treat recall as agreement with these labels rather
than strict correctness.

### Live end-to-end smoke test (recorded 2026-11-09)

`live_smoke.py --pace 75` ran against a local server configured for Groq
`qwen/qwen3.8-27b` and passed all 51 checks.

- Upload of `cluttered_nav.png` returned a validated report (score 95, four
  findings), the stored screenshot was served, and the audit appeared in
  history and the dashboard summary.
- Redesign and per-finding code suggestions completed and persisted. Review
  state changes (status, note retention, and clearing) were verified.
- PDF export returned an 11.5 KB attachment with the correct content type.
- URL capture of `https://example.com` ran axe-core 4.10.2 (status complete,
  heuristic score 100, no violations) and produced its own report.
- A loopback URL was rejected with 400, and both audits were deleted together
  with their upload files.
- The run needed three rate-limit waits and one transient retry, all handled by
  the script. Result: `results/live-smoke-groq-2026-11-09.json`.

The Groq free tier used for this project advertises 7,000 input tokens per
minute. A 1280x800 screenshot plus the audit prompt is roughly 2,000-3,000
input tokens, so successive audits can return HTTP 429. The app maps that to a
retryable 503 with `Retry-After`; the evaluation harness waits and retries. The
recorded latency numbers therefore include quota waits where applicable and are
not a model-speed benchmark.

## Limitations

- Sixteen cases (five synthetic plus eleven real snapshots) are still a small,
  non-representative sample of real products and layouts.
- One reviewer wrote every label; there is no inter-rater agreement estimate.
  The real-page labels are also limited to what a screenshot can show.
- Keyword-category matching is reproducible but narrower than semantic review.
- Screenshots cannot demonstrate keyboard, focus, hover, responsive, or screen
  reader behaviour. URL capture adds axe-core results separately.
- Precision and actionability require human judgement and are not derived from
  this harness.
- The free provider tier's rate limits make a single clean live run dependent
  on timing.

## Adding real screenshots

1. Add the image under `cases/` and a new object in `manifest.json`.
2. Record reference issues before running the model, including category,
   severity, and a few distinctive keywords.
3. Run the mock provider to check the harness, then the live provider.
4. Keep the raw results and note the model ID, prompt version, date, and any
   provider failures.
5. Prefer several reviewers for precision/actionability claims and report
   disagreement rather than a single averaged label.
