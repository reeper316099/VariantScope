# Phase 10: docs and wrap-up

## Summary

The redesign is finished and documented. Behaviour and data did not change (skin and structure only). Phase 8 (approved additions) was skipped by you, so the Approval List is still just a list.

## What changed in this phase

- `CHANGELOG.md`: new "Unreleased" entry (new look, shape + label per class, Plain mode, bundled fonts, selected colour, 320 px fix).
- `docs/ARCHITECTURE.md`: updated the `styles/` line and added "The look (Helix Glow)": tokens, evidence colours, Plain mode, limits, dev gallery.
- `README.md`: the old demo GIF now says in its caption that it was recorded before the new look.
- This report and the index.

## The whole redesign in one table

| Phase | What it gave you                                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 0     | Audit of the old UI, metaphor map, feature Parity Map (51 rows)                                                                      |
| 1     | Safety net: baseline screenshots, tests, timings                                                                                     |
| 2     | Three mockups; you picked Glass Lab + Deep hero                                                                                      |
| 3     | Tokens, themes, bundled fonts, style guard                                                                                           |
| 4     | Component kit (buttons, inputs, chips, cards, dialog, tabs, drawer, toast, rings, frequency bars, evidence badges) and a dev gallery |
| 5     | New shell and Atlas home                                                                                                             |
| 6     | Gene page, table, 3D card and plot restyled; one shape per ClinVar family everywhere                                                 |
| 7     | Restrained motion, one copy change, README                                                                                           |
| 8     | Skipped by you                                                                                                                       |
| 9     | Verification, 320 px fix                                                                                                             |

## Final numbers

- Tests: Vitest 381, web e2e 73/73, desktop self-test pass, contrast 66/66, style guard 49 legacy items (was 85).
- Size: CSS 26.81 kB (6.39 gzip), app JS 227.79 kB (79.91 gzip). Home start-up (median of 7): DOMContentLoaded 36 ms, first paint 56 ms (was 32 and 48).

## Still open (honest list)

- `docs/demo.gif` and `docs/screenshots/desktop-*.png` show the old look. I can't record or generate them from here. Left in place and captioned, not deleted.
- Not looked at by me: desktop webviews on each OS, folder screens, selected-variant contrast over the 3D backbone, frame rate. 27 Parity Map rows are unticked for that reason.
- 49 hard-coded colour/spacing items remain (pLDDT and density swatches are intentionally fixed, they are AlphaFold's standard scale).
- Approval List (nothing built): Plain-mode setting, reduced-effects setting, jump-to palette, "not in gnomAD" copy, exact ClinVar label beside merged class, colourblind helper, shared `tokens.css` export.
- Nothing is released: this is on branch `helix-glow-redesign` (draft PR #5). A release is a tag after merge and green CI; I haven't tagged anything.

## Needs from me

- Look through the unticked parity rows on the desktop app.
- Say when to mark PR #5 ready and merge. Tell me if you want a version bump (this would be 0.8.0) and a release tag afterwards.
