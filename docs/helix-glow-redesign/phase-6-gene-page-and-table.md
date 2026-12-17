# Phase 6 (part 1): gene page and variant table

Per the plan, I stopped after the first two screens. Remaining screens (3D viewer card, plot, constraint, overview, dialogs, folders, banners) are not redone yet.

## Summary

Screen 1, the gene page summary: the gene header is a glass card with three fixed source chips; the three share stat cards (pathogenic share, pathogenic in confident regions, pathogenic absent or ultra-rare) get a progress ring beside the printed number. Screen 2, the variant table: the ClinVar class is now the Evidence badge (shape + label + colour) and the gnomAD column gets a frequency mini-bar with its sample size.

## What changed

- `src/index.html`: `#gene-header` gets the `glass` class (blur layers on the gene page: top bar + gene header = 2, budget 3).
- `src/ui/cards.js`: source chips in the gene header ("AlphaFold DB (structure)", "ClinVar (variants)", "gnomAD (frequencies)"; fixed labels, nothing fetched); rings on the three share cards, drawn only when the denominator is above 0 (otherwise no ring and the card still says "not available"); selected-variant card shows the Evidence badge; the text row no longer starts with a circle symbol, because it contradicted the badge's triangle for Pathogenic.
- `src/ui/table.js`: classification cell uses `evidenceBadge` (hover title still shows ClinVar's exact label); AF cell uses the frequency bar with "of N" when gnomAD gave a sample size, and plain text when the frequency is unknown. The old `.pill` markup is no longer used by the table.
- `src/ui/gauge.js`: `ringOnly` helper. `src/styles/components.css`: stat-card ring layout, no-wrap for badges and bars.
- Text, numbers, filters, sorting, paging, CSV and selection are unchanged.

## Evidence

[phase-6/](phase-6/): BRCA1 and TP53, desktop dark, desktop light, phone. These are live public data for two well-known genes (no personal data). I looked at the TP53 desktop dark shot only.

## Checks run

| Check                                                                   | Result                                                                                   |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ESLint, Prettier, style guard                                           | ran and passed (60 legacy items remain)                                                  |
| Vitest                                                                  | ran and passed, 379                                                                      |
| Web build                                                               | ran and passed; CSS 26.10 kB (6.24 gzip), JS 227.84 kB (79.93 gzip)                      |
| Playwright web e2e                                                      | ran and passed, 73/73 (8.6 min)                                                          |
| Screenshots                                                             | generated for 6 views; looked at 1 (TP53 dark). Light and phone not viewed               |
| Contrast of rings, badges and chips on the real page                    | not re-measured; the Phase 3 contrast test covers the tokens, not these exact placements |
| Keyboard path through the table, 200% zoom, Plain mode, desktop webview | not run                                                                                  |

## Problems found (not fixed)

- The selected-row bar is teal, but the plot and 3D selection ring is still hard-coded yellow.
- The three source chips repeat what the top bar already says on the gene page; I kept them because they sit next to the data timestamp. Say if you want them gone.
- The AF column still shows "not available" next to an "absent" badge (copy change is on the Approval List).

## Follow-up: shapes unified (you said "Yes, unify")

- Filter chips now carry the badge's symbols: ▲ Pathogenic, △ Likely pathogenic, ⊟ Conflicting, ◆ VUS, ○ Likely benign, ● Benign. The two e2e tests that click the Pathogenic chip were updated (`● Pathogenic` → `▲ Pathogenic`); nothing else in the tests changed.
- Plot markers: triangle for Pathogenic and Likely pathogenic, circle for Benign and Likely benign, diamond for VUS, square for Conflicting. The plot cannot tell "likely" from "definite" by shape alone, because an outline there already means "frequency unknown"; the tooltip names the exact class. This loses a distinction the old plot made (circle vs triangle for definite vs likely). The table, chips and tooltip still make it.
- Plot legend marks are triangle, circle and diamond (CSS shapes), and a new legend line explains VUS (diamond) and Conflicting (square). The 3D legend keeps round swatches because the 3D view draws spheres for every class.
- New unit tests: plot marker matches the badge's shape family for every class; one chip glyph per class (381 tests).

## Parity Map

Not ticked. Table sorting, filtering, paging, selection and CSV are covered by the passing e2e tests, but I haven't ticked rows because screens 3+ aren't done.

## Approval List

Unchanged: "not in gnomAD" copy, show ClinVar's exact label beside the merged class, jump-to palette, Plain-mode and reduced-effects settings, colourblind helper, shared `tokens.css` export. Not new, but now blocking: unifying shapes across plot/chips/legend (changes e2e selectors, no behaviour change).

## Needs from me

- Look at the screenshots, mostly the stat rings and the table badges.
- Decide: unify shapes to the badge language everywhere (I recommend yes; I'll update the e2e selectors).
- Say "go" to continue Phase 6 with the next screens.
