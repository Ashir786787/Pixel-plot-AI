# Real-page evaluation snapshots

These eleven screenshots were captured on **2026-11-08** from public pages at
1440 x 900, except `wikipedia-mobile.png`, which is 390 x 844. They extend the
synthetic fixture in the parent directory toward real products and bring the
combined set to 16 cases.

## Why a separate manifest

The five synthetic cases in `../manifest.json` are deterministic and have a
recorded baseline. These captures are dated snapshots of live pages, so mixing
them into the synthetic manifest would silently change the committed baseline
and its recorded metrics. Keep the two sets separate and state which manifest a
result came from.

## How labels were written

Labels were written **before the vision model ran**, from two sources:

1. DOM measurements collected by `evaluation/capture_real_cases.py`: font sizes,
   paragraph widths, navigation link counts, button-style variants, interactive
   target sizes, and horizontal overflow.
2. axe-core 4.10.2 with WCAG A/AA tags, using the same vendored bundle as the
   product.

Only visually observable issues are labelled. DOM-only failures such as missing
`alt` text, unlabelled inputs, or a missing iframe title are excluded because a
vision model cannot see them in a screenshot. That keeps the comparison fair and
avoids inflating misses.

`manifest.json` records the evidence for each label in an `evidence` field. The
reviewer was the project author; this is **not** a multi-reviewer benchmark and
carries no inter-rater agreement estimate.

## Cases

| Case | Source | Viewport | Focus |
|---|---|---|---|
| `real-hacker-news` | news.ycombinator.com | 1440 x 900 | Tiny text, low contrast in a dense list. |
| `real-python-org` | python.org | 1440 x 900 | Competing actions and a large navigation tree. |
| `real-mdn-home` | developer.mozilla.org | 1440 x 900 | Small, tight article-card text; uniform cards. |
| `real-wikipedia-main` | wikipedia.org | 1440 x 900 | Language/project grid versus search. |
| `real-wikipedia-article` | en.wikipedia.org/wiki/Usability | 1440 x 900 | Wide line length, dense chrome, small targets. |
| `real-wikipedia-mobile` | en.wikipedia.org/wiki/Usability | 390 x 844 | Horizontal overflow, touch targets, nav density. |
| `real-github-home` | github.com | 1440 x 900 | Button-style variance and competing sign-in actions. |
| `real-stackoverflow-questions` | stackoverflow.com/questions | 1440 x 900 | Small metadata and a flat, dense list. |
| `real-bbc-news` | bbc.com/news | 1440 x 900 | Equal prominence across many stories. |
| `real-govuk-home` | gov.uk | 1440 x 900 | Lower-defect control; long service list. |
| `real-w3org-home` | w3.org | 1440 x 900 | Wide text column and mixed link weight. |

## Running

From `backend/`:

```powershell
# Recorded offline baseline for this set
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider mock `
  --manifest evaluation\cases\real\manifest.json `
  --name mock-real-captures

# A live subset (free-tier quota waits apply)
.\.venv\Scripts\python.exe evaluation\run_eval.py `
  --provider groq `
  --manifest evaluation\cases\real\manifest.json `
  --cases real-hacker-news,real-python-org,real-mdn-home,real-wikipedia-article,real-wikipedia-mobile `
  --name groq-real-captures-subset `
  --min-retry-wait 70 --max-retry-wait 90 `
  --transient-retries 2 --delay 20 --max-completion-tokens 2048
```

The recorded subset run is `../results/groq-real-captures-subset.md`. It
completed 4/5 cases, recalled 6/13 labelled issues over the attempted subset
(6/10 among completed cases), and recorded the desktop Wikipedia timeout as a
rate-limit failure. The mock baseline for all eleven cases is
`../results/mock-real-captures.md`.

## Refreshing

```powershell
.\.venv\Scripts\python.exe evaluation\capture_real_cases.py            # measure only
.\.venv\Scripts\python.exe evaluation\capture_real_cases.py --refresh  # overwrite PNGs
```

If you refresh the images, re-check the labels against the new evidence and
update the `capturedAt` date. Live pages change: a label that was true in
November 2026 may not survive a redesign.

## Limitations

- Dated snapshots, not a reproducible build of each site.
- One reviewer, no inter-rater agreement.
- Desktop only except one mobile capture.
- Labels cover visible symptoms, not semantic HTML or keyboard behaviour.
- Third-party page content belongs to its respective owners and is included only
  as evaluation evidence for this academic project.
