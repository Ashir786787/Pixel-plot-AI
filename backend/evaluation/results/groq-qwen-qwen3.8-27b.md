# PixelPilot AI evaluation results

- Generated: 2026-11-06T07:45:09Z
- Provider: Groq vision (`qwen/qwen3.8-27b`)
- Max completion tokens: 2048
- Prompt: audit-prompt-v1
- Manifest: `manifest.json` v1.0.0 (labels reviewed 2026-11-06)
- Cases: 5 (0 failed)

## Aggregate

| Metric | Value |
|---|---|
| Reference issues | 9 |
| Recalled issues | 4 |
| Issue recall | 44% |
| Category recall | 70% |
| Severity agreement (matched) | 50% |
| Schema validity (completed outputs) | 100% |
| Mean findings per case | 4.4 |
| Unmatched model findings | 18 |
| Mean model latency | 4.77 s |
| Max model latency | 10.28 s |
| Mean wall time per case | 177.453 s |
| Max wall time per case | 356.31 s |

## Per case

| Case | Recalled | Category recall | Severity agreement | Findings | Schema | Model | Wall |
|---|---|---|---|---|---|---|---|
| Low-contrast helper copy | 1/2 | 50% | 0% | 4 | valid | 3.67 s | 88.471 s |
| Uneven card spacing | 2/2 | 100% | 50% | 5 | valid | 10.28 s | 294.324 s |
| Inconsistent button treatments | 0/2 | 50% | n/a | 4 | valid | 3.47 s | 74.076 s |
| Unreadable line length | 1/1 | 100% | 100% | 5 | valid | 3.15 s | 74.082 s |
| Cluttered navigation and CTAs | 0/2 | 50% | n/a | 4 | valid | 3.28 s | 356.314 s |

## Detail

### Low-contrast helper copy

_Helper text uses #E2E8F0 on a white card, and two identical primary buttons compete._

- Matched **Helper text has very low contrast on the card** -> *Illegible text in Workspace activity card* (accessibility, Critical)
- Missed **Two identical primary buttons compete for attention** (consistency)

Model findings:

- `accessibility` / Critical / priority 80: Illegible text in Workspace activity card
- `usability-conversion` / High / priority 80: Ambiguous duplicate primary actions
- `typography-readability` / Medium / priority 36: Low contrast on 'Last updated' label
- `spacing-alignment` / Low / priority 19: Excessive vertical whitespace

### Uneven card spacing

_Repeated project cards use uneven vertical gaps and inconsistent horizontal offsets, with a dense activity list._

- Matched **Repeated cards use an uneven spacing rhythm** -> *Activity feed lacks visual grouping* (spacing-alignment, Medium)
- Matched **Dense activity list lacks grouping and hierarchy** -> *Lack of visual hierarchy in project cards* (visual-hierarchy, Medium)

Model findings:

- `usability-conversion` / High / priority 64: Ambiguous primary call to action
- `visual-hierarchy` / Medium / priority 48: Lack of visual hierarchy in project cards
- `spacing-alignment` / Medium / priority 48: Activity feed lacks visual grouping
- `accessibility` / Medium / priority 48: Low contrast on secondary text
- `spacing-alignment` / Low / priority 14: Inconsistent card alignment

### Inconsistent button treatments

_Save, Cancel, and Delete use different radii, heights, fills, and borders; the destructive action sits beside the primary action._

- Missed **Buttons for comparable actions use different visual treatments** (consistency)
- Missed **Destructive action competes with the primary save action** (visual-hierarchy)

Model findings:

- `usability-conversion` / High / priority 80: Destructive action placed adjacent to primary action
- `visual-hierarchy` / Medium / priority 48: Ambiguous state of notification toggle
- `spacing-alignment` / Medium / priority 38: Inconsistent visual grouping of form sections
- `accessibility` / Low / priority 24: Low contrast for secondary navigation links

### Unreadable line length

_Body copy runs almost the full page width with no readable measure, and the inner heading is visually weak._

- Matched **Paragraph line length is too long to read comfortably** -> *Excessive line length (measure) for body copy* (typography-readability, High)

Model findings:

- `typography-readability` / High / priority 80: Excessive line length (measure) for body copy
- `usability-conversion` / High / priority 80: Lack of a primary call-to-action (CTA) in the header
- `visual-hierarchy` / Medium / priority 38: Weak visual hierarchy in the hero section
- `accessibility` / Medium / priority 29: Low contrast for secondary navigation links
- `spacing-alignment` / Medium / priority 19: Inconsistent vertical rhythm and spacing

### Cluttered navigation and CTAs

_Eight equal-weight navigation chips include marketing, account, and demo links, and three equally prominent calls to action compete below the headline._

- Missed **Navigation mixes too many equal-weight destinations** (usability-conversion)
- Missed **Three primary calls to action compete for the next step** (visual-hierarchy)

Model findings:

- `spacing-alignment` / High / priority 80: Navigation bar overflows viewport
- `visual-hierarchy` / Medium / priority 60: Excessive empty whitespace
- `accessibility` / Medium / priority 48: Low contrast on secondary text
- `consistency` / Low / priority 26: Inconsistent button styling

## How to read this

A reference issue counts as recalled when a finding has the same category and
contains at least one label keyword in its title, evidence, recommendation, or
implementation hint. Extra findings are reported as unmatched but are not
automatically wrong: the model may notice real defects the labels did not list.
Metrics therefore describe agreement with this small synthetic fixture, not
objective UX accuracy or performance on production screenshots.
