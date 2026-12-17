# Phase 9: verification

## Summary

I re-checked the redesign end to end. One real bug turned up and is fixed: on a 320 px wide screen the gene page scrolled sideways by 9 px. Everything else I measured passed. Phase 8 was skipped by you, so nothing was added.

## What changed

- `src/styles/components.css` (3 small rules, no look change on normal screens):
  - the "Colour by" select (`.field select`) and its row (`.control-row`) may now shrink to the card instead of forcing the page wider;
  - the number and ring in the stat cards (`.stat-main`) wrap instead of overflowing in the narrow two-column grid.
- Parity Map: 24 of 51 rows ticked, only where a check I ran covers the row.

## Evidence

- At 320 px the gene page was 329 px wide (page 320). Cause found by listing every element past the right edge: the select (248 px wide inside a 258 px card) and the stat-card rings. After the fix it is 320 = 320.
- Blur layers (limit 3): home 2, gene page 2. Plain mode and the OS "more contrast" setting both drop it to 0.
- Contrast: 66 of 66 pairs pass (33 per theme).
- Start-up (production build, headless Chrome, median of 7 cold loads of the home page):

| Metric                 | Before redesign | Now   |
| ---------------------- | --------------- | ----- |
| DOMContentLoaded       | 32 ms           | 36 ms |
| load                   | 33 ms           | 38 ms |
| first contentful paint | 48 ms           | 56 ms |

A few milliseconds slower (fonts and CSS). Home page only; the gene page was not timed.

## Checks run

| Check                                                                | Result                                                                                                                                                                                  |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint, Prettier, style guard                                        | ran and passed (49 legacy items left)                                                                                                                                                   |
| Vitest                                                               | ran and passed, 381                                                                                                                                                                     |
| Web build                                                            | ran and passed                                                                                                                                                                          |
| Playwright web e2e (live public APIs)                                | ran and passed, 73/73 (8.9 min), after the CSS fix                                                                                                                                      |
| Desktop app: Go build + hidden `nav` self-test (macOS)               | ran and passed (new tab/window blocked, navigation away blocked)                                                                                                                        |
| CI on PR #5, last commit                                             | all jobs pass. macOS first showed "cancelled" with no steps run (runner never started); I re-ran that job and it passed in 2 min                                                        |
| Contrast, both themes                                                | ran and passed, 66/66                                                                                                                                                                   |
| Keyboard walk (headless Chrome)                                      | home: 10 stops, gene page: 80 stops, all with a visible focus ring. The walk stopped at 80, so the full gene-page tab order was not finished                                            |
| Gallery keyboard check                                               | ran and passed (52 controls, dark and light)                                                                                                                                            |
| 200% zoom (640 px wide)                                              | ran and passed, no sideways scroll on home or gene page                                                                                                                                 |
| 320 px wide                                                          | failed before (9 px), passed after the fix; home page also fine                                                                                                                         |
| Reduced motion / reduced transparency / more contrast / manual Plain | ran and passed: animation stops under reduced motion; blur goes to 0 under "more contrast" and manual Plain. Forced-colors keeps the glass (the browser overrides colours there anyway) |
| Desktop webview looks (macOS WebKit, Windows, Linux)                 | not looked at by me; only the self-test and CI ran                                                                                                                                      |
| Real frame rate / CPU cost, no-GPU fallback                          | not measured                                                                                                                                                                            |
| Folder screens (desktop only)                                        | not looked at                                                                                                                                                                           |
| Selected-variant contrast over the 3D backbone                       | not measured                                                                                                                                                                            |

## Parity Map

24 of 51 ticked. Ticked: P01-P03, P07, P08, P17, P19, P21-P24, P26, P31, P32, P34-P42, P49 (web e2e plus the browser checks). Not ticked, because nothing I ran covers them properly: P04-P06, P09-P16, P18, P20, P25, P27-P30, P33 (clicking works, tooltip text not checked), P43-P48, P50 (strict CSP: the self-test and CI pass, but I did not re-read the shipped page headers), P51 (390 px mobile: 320 and 640 px checked, 390 not looked at). These are things you or Phase 10 should look at by eye.

## Decisions

- Fixed the overflow with three CSS rules instead of hiding anything at narrow widths.
- Did not tick rows I only believe still work.

## Problems / risks

- The e2e suite hits live public APIs, so a red run can be an upstream hiccup. One earlier run had a single failure that did not reproduce (passed twice alone and in the next full run); cause unproven.
- The desktop screenshots and `docs/demo.gif` are still the old look.
- 49 hard-coded colour/spacing items are still in the style guard's allow-list.

## Approval List

Unchanged, nothing built (Phase 8 skipped): Plain-mode setting, reduced-effects setting, jump-to palette, "not in gnomAD" copy, exact ClinVar label next to merged class, colourblind helper, shared `tokens.css` export.

## Needs from me

- Eyeball the unticked parity rows on the desktop app (especially saved genes/folders and the 3D card) and tell me anything that looks off.
- Say "go" for Phase 10 (docs and wrap-up), and tell me whether the stale desktop screenshots and demo GIF should be left, removed from the README, or re-recorded by you.
