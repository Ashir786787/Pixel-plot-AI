# PixelPilot AI evaluation results

- Generated: 2026-11-08T15:30:23Z
- Provider: Mock vision (offline) (`deterministic-mock-v1`)
- Max completion tokens: 4096
- Prompt: audit-prompt-v1
- Manifest: `manifest.json` v1.0.0 (labels reviewed 2026-11-08)
- Cases: 11 (0 failed)

## Aggregate

| Metric | Value |
|---|---|
| Reference issues | 24 |
| Recalled issues | 19 |
| Issue recall | 79% |
| Category recall | 100% |
| Severity agreement (matched) | 26% |
| Schema validity (completed outputs) | 100% |
| Mean findings per case | 6.0 |
| Unmatched model findings | 47 |
| Mean model latency | 0.0 s |
| Max model latency | 0.01 s |
| Mean wall time per case | 0.001 s |
| Max wall time per case | 0.01 s |

## Per case

| Case | Recalled | Category recall | Severity agreement | Findings | Schema | Model | Wall |
|---|---|---|---|---|---|---|---|
| Hacker News front page | 2/2 | 100% | 50% | 6 | valid | 0.01 s | 0.006 s |
| Python.org homepage | 3/3 | 100% | 33% | 6 | valid | 0.00 s | 0.0 s |
| MDN Web Docs homepage | 2/2 | 100% | 50% | 6 | valid | 0.00 s | 0.0 s |
| Wikipedia portal | 2/2 | 100% | 50% | 6 | valid | 0.00 s | 0.0 s |
| Wikipedia article (desktop) | 2/3 | 100% | 0% | 6 | valid | 0.00 s | 0.0 s |
| Wikipedia article (mobile) | 1/3 | 100% | 0% | 6 | valid | 0.00 s | 0.0 s |
| GitHub homepage | 2/2 | 100% | 0% | 6 | valid | 0.00 s | 0.0 s |
| Stack Overflow question list | 2/2 | 100% | 50% | 6 | valid | 0.00 s | 0.0 s |
| BBC News homepage | 1/2 | 100% | 0% | 6 | valid | 0.00 s | 0.0 s |
| GOV.UK homepage | 0/1 | 100% | n/a | 6 | valid | 0.00 s | 0.0 s |
| W3C homepage | 2/2 | 100% | 0% | 6 | valid | 0.00 s | 0.0 s |

## Detail

### Hacker News front page

_Dense link list with very small metadata and low-contrast secondary text._

- Matched **Story titles and metadata use very small text** -> *Body text may be difficult to scan at this line length* (typography-readability, Medium)
- Matched **Secondary links and metadata have low contrast** -> *Muted helper text shows a likely contrast concern* (accessibility, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Python.org homepage

_A marketing homepage with a large navigation tree and several prominent actions._

- Matched **Several calls to action compete in the header and hero** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)
- Matched **Navigation exposes too many links with overlapping labels** -> *Navigation options are not visually grouped by purpose* (usability-conversion, Low)
- Matched **Search and navigation text has low contrast** -> *Muted helper text shows a likely contrast concern* (accessibility, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### MDN Web Docs homepage

_A documentation portal with featured article cards below a large hero._

- Matched **Featured article summaries use small, tightly spaced text** -> *Body text may be difficult to scan at this line length* (typography-readability, Medium)
- Matched **Featured article cards are visually uniform and hard to scan** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Wikipedia portal

_A portal dominated by a language list and a grid of sibling projects._

- Matched **The language and project link grid competes with search** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)
- Matched **The project list mixes many unrelated destinations** -> *Navigation options are not visually grouped by purpose* (usability-conversion, Low)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Wikipedia article (desktop)

_A long encyclopedia article inside a dense site chrome and navigation rail._

- Matched **Article line length is too wide for comfortable reading** -> *Body text may be difficult to scan at this line length* (typography-readability, Medium)
- Matched **Dense navigation and controls crowd the article** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)
- Missed **Small icon and utility links miss target-size guidance** (accessibility)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Wikipedia article (mobile)

_The same article at a phone viewport, with site chrome and wide tables._

- Missed **The page overflows horizontally on a phone viewport** (spacing-alignment)
- Missed **Many mobile controls are smaller than the minimum touch target** (accessibility)
- Matched **Mobile navigation exposes too many links** -> *Navigation options are not visually grouped by purpose* (usability-conversion, Low)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### GitHub homepage

_A developer platform homepage with a large navigation tree and repeated sign-in actions._

- Matched **Button treatments vary across comparable actions** -> *Repeated components use different visual treatments* (consistency, Medium)
- Matched **Several sign-in and sign-up actions compete** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### Stack Overflow question list

_A dense question feed with metadata, tags, and a busy sidebar._

- Matched **Question metadata and tags use very small text** -> *Body text may be difficult to scan at this line length* (typography-readability, Medium)
- Matched **The dense question list lacks scanning hierarchy** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### BBC News homepage

_A news homepage with many stories and section links above the fold._

- Missed **Many stories receive equal visual prominence** (visual-hierarchy)
- Matched **Section and navigation links compete with the headlines** -> *Navigation options are not visually grouped by purpose* (usability-conversion, Low)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### GOV.UK homepage

_A deliberately plain public-service homepage used as a lower-defect control._

- Missed **The long service list has weak grouping** (visual-hierarchy)

Model findings:

- `visual-hierarchy` / High / priority 64: Primary call-to-action competes with secondary actions
- `accessibility` / High / priority 38: Muted helper text shows a likely contrast concern
- `consistency` / Medium / priority 38: Repeated components use different visual treatments
- `spacing-alignment` / Medium / priority 29: Spacing rhythm is inconsistent between grouped elements
- `typography-readability` / Medium / priority 22: Body text may be difficult to scan at this line length
- `usability-conversion` / Low / priority 14: Navigation options are not visually grouped by purpose

### W3C homepage

_A standards organization homepage mixing news, events, and technical links._

- Matched **Body text spans a very wide column** -> *Body text may be difficult to scan at this line length* (typography-readability, Medium)
- Matched **News and event links lack a clear reading order** -> *Primary call-to-action competes with secondary actions* (visual-hierarchy, High)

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
Metrics therefore describe agreement with this reviewed case set, not
objective UX accuracy or performance on production screenshots.
