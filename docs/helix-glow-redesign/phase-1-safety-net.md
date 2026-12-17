# Phase 1: Safety net

## Summary

- Created branch `helix-glow-redesign` (all redesign work happens here, not on `main`).
- Recorded a full baseline, including the 73 live-API Playwright web tests (all pass).
- Added one new unit test file for display honesty (6 tests); checked it by breaking the code on purpose and watching it fail.
- Measured web startup. Captured "before" screenshots of every web screen state the screenshot spec covers.

## What changed

- New: `tests/unit/display-honesty.test.js`
- New: `docs/helix-glow-redesign/before/` (6 PNGs: BRCA1 and TP53, desktop light, desktop dark, 390 px mobile)
- No app source files changed.

## Checks run (baseline, before any redesign code)

| Check                                                                                        | Result                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint                                                                                       | ran and passed                                                                                                                                                            |
| Vitest                                                                                       | ran and passed: 20 files, 326 tests (before the new file)                                                                                                                 |
| Vitest with the new file                                                                     | ran and passed: 21 files, 332 tests                                                                                                                                       |
| Web build                                                                                    | ran and passed. CSS 13.15 kB (3.67 gzip), app JS 222.40 kB (78.08), 3Dmol lazy chunk 570.27 kB (162.63), HTML 12.17 kB                                                    |
| Playwright web e2e (`--project=web`, headless Chrome, live ClinVar/gnomAD/UniProt/AlphaFold) | ran and passed: 73 of 73 in 8.4 min, no retries                                                                                                                           |
| Web startup (headless Chrome, local preview server, median of 7 cold loads)                  | DOMContentLoaded 32 ms, load 33 ms, first contentful paint 48 ms. Home page only, no gene loaded, no GPU, fast local server: a relative baseline, not a real-world number |
| Desktop (Go) tests and desktop e2e                                                           | not run (UI-only redesign; CI runs them)                                                                                                                                  |
| Typecheck                                                                                    | not applicable (plain JS)                                                                                                                                                 |
| Desktop startup benchmark (`scripts/bench-desktop.mjs`)                                      | not run (needs a full Go build); will run in Phase 9 on this Mac                                                                                                          |

## Display-honesty test (what it guards)

Uses one synthetic demo record (no real data). Proves: missing allele frequency and scores read "not available"; a zero denominator gives "not available", never 0% or NaN; a failed gnomAD lookup is "unknown", never "absent"; CSV leaves missing values empty, never 0; summary sentences say "not available" instead of inventing numbers.
Sanity check: I changed `formatAf(null)` to return `'0'` and 2 of the 6 tests failed as expected; I reverted that change.
Limit: it covers the data layer. The table's own "not available" literals (`src/ui/table.js`) are covered only by the existing e2e test in `web-states.spec.js`.

## Side effect to know about

Running the e2e suite also runs `web-screenshots.spec.js`, which overwrites the README screenshots in `docs/screenshots/`. I copied the fresh ones to `docs/helix-glow-redesign/before/` and restored the originals with `git checkout`. They show public example genes (BRCA1, TP53) from live ClinVar and gnomAD, not personal data.

## Parity Map

No rows ticked (nothing changed in the app). The e2e pass shows all 51 rows work today.

## Decisions

- Used the existing 73 e2e tests as the main safety net instead of writing new ones; coverage is already broad (search, table, plot, 3D selection, saved genes, folders, states, security).
- Kept the honesty test at the data layer because the unit tests run in Node with no DOM.

## Problems and risks

- The e2e tests depend on live public APIs, so a future failure may be an API change, not a redesign bug. Phase 9 will re-run them and compare.
- Startup numbers are from headless Chrome, not the desktop webviews.
- Windows/Linux webviews not tested here.

## Approval List updates

None new.

## Needs from me

Nothing blocking. Phase 2 will produce three standalone mockups (Bioluminescent Deep, Glass Lab, Aurora Day) in a gitignored scratch folder; say "go" to start.

## Next phase

Phase 2: three mockups with synthetic demo data, contrast numbers, colourblind simulation of the Evidence badges, font pairing and a recommendation.
