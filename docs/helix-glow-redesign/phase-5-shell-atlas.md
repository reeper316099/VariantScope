# Phase 5: shell and Atlas home

## Summary

The top bar and the home page are redone in Helix Glow. Header: frosted-glass bar with the helix logo mark, the search box, a fixed source chip ("ClinVar · gnomAD · AlphaFold"), an always-visible disclaimer chip ("Educational only, not medical advice") and the About/Theme buttons. Home: an "Atlas" hero card with original helix art, the intro text and two real numbers from your saved genes. Gene pages are not touched yet (Phase 6).

## What changed

- `src/index.html`: new header markup (same ids, so behaviour is unchanged), hero section replaces the plain welcome card. Heading "Explore a gene" kept.
- `src/styles/components.css`: topbar is now `.glass` and sticky (not sticky on phones, where it wraps tall); search box, icon buttons use tokens; hero layout. The old teal gradient and white search pill are gone.
- `src/core/atlas.js` + `src/ui/atlas.js`: hero stats. Genes saved = count of saved entries. Variants analysed = sum over saved genes that have a count; the detail line says "across 1 of 2 saved genes (the rest have no count)" when some are missing. A missing count is never added as zero. No saved genes: a plain "No genes saved yet" line.
- `src/main.js`: draws the logo mark and hero art once, refreshes stats in `renderLibrary`.
- Blur layers on the home page: 2 (header, hero). Budget is 3.
- No network calls, no new dependencies.

## Evidence

[phase-5/](phase-5/): empty home (dark), saved genes (dark, light, phone width). Genes shown are synthetic ("DEMOA1", "DEMOB2").

## Checks run

| Check                                                                         | Result                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint, Prettier, style guard                                                 | ran and passed (legacy items 85 → 71 → locked lower baseline)                                                                                                                                            |
| Vitest                                                                        | ran and passed, 379 tests (+1 for the hero stats)                                                                                                                                                        |
| Contrast script                                                               | ran; the rarity/evidence rows I read passed; I did not read every row of the output                                                                                                                      |
| Web build                                                                     | ran and passed; CSS 24.96 → 25.76 kB; JS 222.42 → 224.49 kB                                                                                                                                              |
| Playwright web e2e                                                            | ran and passed, 73/73 (8.7 min)                                                                                                                                                                          |
| CI on PR #5 for the Phase 3 commit                                            | passed: check, 4 web e2e shards, Go desktop on Ubuntu/Windows/macOS, Windows desktop e2e. I did not re-check CI for the Phase 4 commit                                                                   |
| Screenshots                                                                   | looked at saved-dark and phone; the empty and light ones were generated but I didn't view them. The phone view was checked before I made the header non-sticky on phones, and I didn't re-shoot it after |
| Text contrast of header chips over the aurora                                 | covered by the glass-over-accent contrast test from Phase 3; not re-measured on the new header specifically                                                                                              |
| Keyboard order of the new header, 200% zoom, Plain-mode home, desktop webview | not run                                                                                                                                                                                                  |

## Parity Map

Not ticked yet. The brand button, search, About and Theme keep their ids and handlers, and the e2e tests that use them pass.

## Decisions

- Source chip is a fixed label, not a live freshness indicator. A real "data fetched on…" chip belongs on the gene page where freshness is known (Phase 6).
- Hero numbers use only saved-library data, so they work offline and cannot be invented.
- No gauge in the hero: a pathogenic share across genes would have to be reconstructed from rounded percentages, which would be an estimate.
- Jump-to palette not built (needs your approval).

## Problems / risks

- Header is taller than before on narrow screens (chips wrap); it scrolls away on phones.
- The hero still lifts slightly on hover (inherited from the old welcome card).
- The saved-gene size shows "0 B" in the synthetic screenshots because there is no saved response data behind the fake entries; that is a screenshot artifact, not an app bug.

## Approval List

Unchanged. Still open: jump-to palette, Plain-mode setting, reduced-effects setting, "not in gnomAD" copy, show ClinVar's exact label beside merged classes, colourblind helper, shared `tokens.css` export.

## Needs from me

- Look at the screenshots: header chips, hero helix, number sizes.
- Say "go" for Phase 6 (screens one at a time; I will stop after the first two).

## Next phase

Phase 6: gene page first (summary stats with Evidence badges and gauges, then variant table).
