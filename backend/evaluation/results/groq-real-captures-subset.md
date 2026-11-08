# PixelPilot AI evaluation results

- Generated: 2026-11-08T15:38:18Z
- Provider: Groq vision (`qwen/qwen3.8-27b`)
- Max completion tokens: 2048
- Prompt: audit-prompt-v1
- Manifest: `manifest.json` v1.0.0 (labels reviewed 2026-11-08)
- Cases: 5 (1 failed)

## Aggregate

| Metric | Value |
|---|---|
| Reference issues | 13 |
| Recalled issues | 6 |
| Issue recall | 46% |
| Category recall | 63% |
| Severity agreement (matched) | 50% |
| Schema validity (completed outputs) | 100% |
| Mean findings per case | 3.0 |
| Unmatched model findings | 9 |
| Mean model latency | 3.068 s |
| Max model latency | 4.03 s |
| Mean wall time per case | 73.146 s |
| Max wall time per case | 212.41 s |

## Per case

| Case | Recalled | Category recall | Severity agreement | Findings | Schema | Model | Wall |
|---|---|---|---|---|---|---|---|
| Hacker News front page | 2/2 | 100% | 50% | 3 | valid | 2.90 s | 2.902 s |
| Python.org homepage | 2/3 | 100% | 50% | 5 | valid | 4.03 s | 74.595 s |
| MDN Web Docs homepage | 1/2 | 50% | 100% | 4 | valid | 3.11 s | 3.108 s |
| Wikipedia article (desktop) | 0/3 (error) | 0% | n/a | 0 | error | n/a s | 212.412 s |
| Wikipedia article (mobile) | 1/3 | 67% | 0% | 3 | valid | 2.23 s | 72.714 s |

## Detail

### Hacker News front page

_Dense link list with very small metadata and low-contrast secondary text._

- Matched **Story titles and metadata use very small text** -> *Severe horizontal truncation of list items* (typography-readability, High)
- Matched **Secondary links and metadata have low contrast** -> *Low contrast for metadata text* (accessibility, Medium)

Model findings:

- `typography-readability` / High / priority 100: Severe horizontal truncation of list items
- `accessibility` / Medium / priority 48: Low contrast for metadata text
- `spacing-alignment` / Low / priority 24: Inconsistent vertical spacing between list items

### Python.org homepage

_A marketing homepage with a large navigation tree and several prominent actions._

- Matched **Several calls to action compete in the header and hero** -> *Top navigation bar visual clutter* (visual-hierarchy, Medium)
- Missed **Navigation exposes too many links with overlapping labels** (usability-conversion)
- Matched **Search and navigation text has low contrast** -> *Low contrast on 'Socialize' button* (accessibility, Medium)

Model findings:

- `visual-hierarchy` / Medium / priority 60: Top navigation bar visual clutter
- `usability-conversion` / Medium / priority 48: Ambiguous primary call to action
- `consistency` / Low / priority 32: Inconsistent button styling
- `visual-hierarchy` / Low / priority 26: Security notice visual weight
- `accessibility` / Medium / priority 19: Low contrast on 'Socialize' button

### MDN Web Docs homepage

_A documentation portal with featured article cards below a large hero._

- Missed **Featured article summaries use small, tightly spaced text** (typography-readability)
- Matched **Featured article cards are visually uniform and hard to scan** -> *Prominent third-party ad disrupts visual hierarchy* (visual-hierarchy, Medium)

Model findings:

- `visual-hierarchy` / Medium / priority 60: Prominent third-party ad disrupts visual hierarchy
- `accessibility` / Medium / priority 48: Low contrast for secondary navigation text
- `usability-conversion` / Low / priority 26: Featured articles cards lack clear visual affordance
- `consistency` / Low / priority 24: Inconsistent button styles

### Wikipedia article (desktop)

_A long encyclopedia article inside a dense site chrome and navigation rail._

**Provider error:** The Groq rate limit was reached. Wait a moment and retry.

- Missed **Article line length is too wide for comfortable reading** (typography-readability)
- Missed **Dense navigation and controls crowd the article** (visual-hierarchy)
- Missed **Small icon and utility links miss target-size guidance** (accessibility)

### Wikipedia article (mobile)

_The same article at a phone viewport, with site chrome and wide tables._

- Matched **The page overflows horizontally on a phone viewport** -> *Crowded top navigation bar* (spacing-alignment, Medium)
- Missed **Many mobile controls are smaller than the minimum touch target** (accessibility)
- Missed **Mobile navigation exposes too many links** (usability-conversion)

Model findings:

- `spacing-alignment` / Medium / priority 60: Crowded top navigation bar
- `usability-conversion` / Low / priority 26: Ambiguous language selector icon
- `consistency` / Low / priority 12: Inconsistent icon alignment

## How to read this

A reference issue counts as recalled when a finding has the same category and
contains at least one label keyword in its title, evidence, recommendation, or
implementation hint. Extra findings are reported as unmatched but are not
automatically wrong: the model may notice real defects the labels did not list.
Metrics therefore describe agreement with this reviewed case set, not
objective UX accuracy or performance on production screenshots.
