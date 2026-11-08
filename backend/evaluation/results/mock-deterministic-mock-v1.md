# PixelPilot AI evaluation results

- Generated: 2026-11-06T07:27:44Z
- Provider: Mock vision (offline) (`deterministic-mock-v1`)
- Max completion tokens: 4096
- Prompt: audit-prompt-v1
- Manifest: `manifest.json` v1.0.0 (labels reviewed 2026-11-06)
- Cases: 5 (0 failed)

## Aggregate

| Metric | Value |
|---|---|
| Reference issues | 9 |
| Recalled issues | 8 |
| Issue recall | 89% |
| Category recall | 100% |
| Severity agreement (matched) | 25% |
| Schema validity (completed outputs) | 100% |
| Mean findings per case | 6.0 |
| Unmatched model findings | 22 |
| Mean latency | 0.001 s |
| Max latency | 0.0 s |

## Per case

| Case | Recalled | Category recall | Severity agreement | Findings | Schema | Latency |
|---|---|---|---|---|---|---|
| Low-contrast helper copy | 2/2 | 100% | 100% | 6 | valid | 0.003 s |
| Uneven card spacing | 1/2 | 100% | 0% | 6 | valid | 0.0 s |
| Inconsistent button treatments | 2/2 | 100% | 0% | 6 | valid | 0.0 s |
| Unreadable line length | 1/1 | 100% | 0% | 6 | valid | 0.0 s |
| Cluttered navigation and CTAs | 2/2 | 100% | 0% | 6 | valid | 0.0 s |

## Detail

### Low-contrast helper copy

_Helper text uses #E2E8F0 on a white card, and two identical primary buttons compete._

- Matched **Helper text has very low contrast on the card** -> *Muted helper text shows a likely contrast concern* (accessibility, High)
- Matched **Two identical primary buttons compete for attention** -> *Repeated components use different visual treatments* (consistency, Medium)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Uneven card spacing

_Repeated project cards use uneven vertical gaps and inconsistent horizontal offsets, with a dense activity list._

- Matched **Repeated cards use an uneven spacing rhythm** -> *Spacing rhythm is inconsistent between grouped elements* (spacing-alignment, Medium)
- Missed **Dense activity list lacks grouping and hierarchy** (visual-hierarchy)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Inconsistent button treatments

_Save, Cancel, and Delete use different radii, heights, fills, and borders; the destructive action sits beside the primary action._

- Matched **Buttons for comparable actions use different visual treatments** -> *Repeated components use different visual treatments* (consistency, Medium)
- Matched **Destructive action competes with the primary save action** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Unreadable line length

_Body copy runs almost the full page width with no readable measure, and the inner heading is visually weak._

- Matched **Paragraph line length is too long to read comfortably** -> *Body text may be difficult to scan at this line length* (typography-readability, Medium)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Cluttered navigation and CTAs

_Eight equal-weight navigation chips include marketing, account, and demo links, and three equally prominent calls to action compete below the headline._

- Matched **Navigation mixes too many equal-weight destinations** -> *Navigation options are not visually grouped by purpose* (usability-conversion, Low)
- Matched **Three primary calls to action compete for the next step** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

## How to read this

A reference issue counts as recalled when a finding has the same category and
contains at least one label keyword in its title, evidence, recommendation, or
implementation hint. Extra findings are reported as unmatched but are not
automatically wrong: the model may notice real defects the labels did not list.
Metrics therefore describe agreement with this small synthetic fixture, not
objective UX accuracy or performance on production screenshots.
