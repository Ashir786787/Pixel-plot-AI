# PixelPilot AI evaluation harness

This folder holds a small, reproducible evaluation set for the vision audit
pipeline. It is deliberately honest about its size: five synthetic screenshots
with defects that were drawn into the images by `generate_cases.py`, not a
production benchmark or a claim of real-world UX accuracy.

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

## Recorded runs

### Mock provider (deterministic regression baseline)

- 5/5 cases completed, schema validity 100%.
- Issue recall 8/9 (88.9%), category recall 100%.
- Severity agreement 25%: the mock provider deliberately returns generic
  severities, so this is a check that the metric works, not a quality claim.

See `results/mock-deterministic-mock-v1.md`.

### Groq `qwen/qwen3.8-27b`

- 4/5 cases completed in the recorded run; one case hit the free-tier rate
  limit after all retries and is recorded as an error rather than hidden.
- Issue recall 5/9 (55.6%), category recall 60%, severity agreement 40% among
  matched issues.
- Schema validity 100% among completed outputs. One earlier live run produced a
  finding with a missing category; the validator now drops only that finding and
  records the repair instead of failing the whole audit.

See `results/groq-qwen-qwen3.8-27b.md` for per-case matches, model findings, and
the exact error.

The Groq free tier used for this project advertises 7,000 input tokens per
minute. A 1280x800 screenshot plus the audit prompt is roughly 2,000-3,000
input tokens, so successive audits can return HTTP 429. The app maps that to a
retryable 503 with `Retry-After`; the evaluation harness waits and retries. The
recorded latency numbers therefore include quota waits where applicable and are
not a model-speed benchmark.

## Limitations

- Five synthetic images are a fixture, not a representative sample of real
  products or mobile layouts.
- One reviewer wrote the labels; there is no inter-rater agreement estimate.
- Keyword-category matching is reproducible but narrower than semantic review.
- Screenshots cannot demonstrate keyboard, focus, hover, responsive, or screen
  reader behaviour. URL capture adds axe-core results separately.
- Precision and actionability require human judgement and are not derived from
  this harness.
- The free provider tier's rate limits make a single clean five-case live run
  dependent on timing.

## Adding real screenshots

1. Add the image under `cases/` and a new object in `manifest.json`.
2. Record reference issues before running the model, including category,
   severity, and a few distinctive keywords.
3. Run the mock provider to check the harness, then the live provider.
4. Keep the raw results and note the model ID, prompt version, date, and any
   provider failures.
5. Prefer several reviewers for precision/actionability claims and report
   disagreement rather than a single averaged label.
