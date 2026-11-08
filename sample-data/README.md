# Sample data

This folder is the entry point for evaluation data. The working fixture currently
lives in `backend/evaluation/cases/` so the harness can load it without path
duplication. `sample-data/` documents the dataset and the labelling workflow; it
does not contain a second copy of the images.

## What is committed

| Path | Contents |
|---|---|
| `backend/evaluation/cases/manifest.json` | Five labelled synthetic cases: id, name, image, viewport, intent, expected issues with category, severity, and keywords. |
| `backend/evaluation/cases/*.png` | Five deterministic 1280×800 synthetic screenshots. |
| `backend/evaluation/cases/real/manifest.json` | Eleven labelled real public pages captured 2026-11-08, with DOM/axe evidence. |
| `backend/evaluation/cases/real/*.png` | Eleven real-page snapshots at 1440×900, plus one 390×844 mobile capture. |
| `backend/evaluation/capture_real_cases.py` | Manual capture and measurement tool for the real-page set. |
| `backend/evaluation/generate_cases.py` | Draws the synthetic screenshots; re-running it reproduces the same images. |
| `backend/evaluation/results/` | Recorded mock and Groq runs as JSON and Markdown. |

The synthetic set is deterministic. The real-page set is a dated snapshot of
live sites and is kept in a separate manifest so the recorded synthetic baseline
does not change. Combined, the two sets contain **16 cases**.

The synthetic images contain deliberately drawn defects such as low-contrast
helper text, uneven spacing, inconsistent buttons, long line length, or
cluttered navigation. The real pages cover news, developer tools, documentation,
marketing, public services, and a mobile layout. Neither set is a representative
production benchmark.

## Manifest shape

```json
{
  "id": "low-contrast-helper",
  "name": "Low-contrast helper copy",
  "image": "low_contrast_helper.png",
  "viewport": "1280 x 800",
  "intent": "Helper text uses #E2E8F0 on a white card...",
  "expected": [
    {
      "label": "Helper text has very low contrast on the card",
      "category": "accessibility",
      "severity": "High",
      "keywords": ["contrast", "helper", "muted", "low contrast", "light grey"]
    }
  ]
}
```

A reference issue is recalled when an unused model finding has the **same
category** and contains at least one keyword in its title, evidence,
recommendation, or implementation hint. A finding cannot satisfy two issues.
Extra findings are reported as unmatched but are not automatically false
positives.

## Adding real screenshots

1. Capture or collect a screenshot at a known viewport. Prefer a page you are
   allowed to store: your own project, a public page whose terms permit it, or a
   screenshot you created. Record the source and date.
2. Put the image in `backend/evaluation/cases/` with a lowercase, descriptive
   filename.
3. Add a manifest entry **before running the model**. Write the expected issues
   from the image and the product intent, not from model output.
4. Use several distinctive keywords per issue, but avoid generic words that
   would match unrelated findings.
5. Run the mock provider first to confirm the harness loads the case:
   `python evaluation\run_eval.py --provider mock --cases <id>`.
6. Run the live provider and keep the raw JSON and Markdown results.
7. For any precision or actionability claim, have at least two reviewers label
   independently and report disagreement. A single-reviewer label is a
   limitation, not a benchmark.

## Suggested real-product coverage

| Segment | Example target | Why |
|---|---|---|
| Ecommerce | Product and checkout pages | Dense hierarchy, CTAs, form clarity. |
| SaaS dashboard | Analytics overview | Data density, navigation, contrast. |
| Marketing landing page | Hero and pricing | Competing actions, line length. |
| Portfolio | Case-study page | Typography, spacing, hierarchy. |
| Mobile layout | 390×844 capture | Responsive and touch-target issues. |
| Public sector / docs | Long-form content | Readability and link clarity. |
| Deliberately poor page | A known-bad mock | High-recall sanity check. |

Aim for 15-30 cases across these segments before making any general claim. The
committed sets now total 16 cases (five synthetic plus eleven real snapshots),
which clears the minimum count but not the reviewer-quality bar. Keep a held-out
subset that is not used while tuning prompts.

## Privacy, licensing, and safety

- Do not commit screenshots containing personal data, private dashboards,
  customer records, or credentials.
- Do not commit content you do not have permission to redistribute.
- Public URL capture must stay within the product's guard: `http`/`https`,
  allowed ports, public addresses, and no private or loopback targets.
- Keep API keys out of the manifest, filenames, and result files.
- Record the model id, prompt version, date, and any provider failures with each
  run.

## Commands

From `backend/`:

```powershell
# Regenerate the synthetic images
.\.venv\Scripts\python.exe evaluation\generate_cases.py

# Offline baseline
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock

# One case
.\.venv\Scripts\python.exe evaluation\run_eval.py --provider mock --cases long-lines

# Real-page snapshot set (separate manifest)
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider mock `
  --manifest evaluation\cases\real\manifest.json `
  --name mock-real-captures

# Live Groq run with free-tier spacing
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider groq --min-retry-wait 70 --max-retry-wait 90 `
  --transient-retries 2 --delay 20 --max-completion-tokens 2048
```

Results are written to `backend/evaluation/results/` by default. See
`backend/evaluation/README.md` for the metric definitions and the recorded
numbers.
