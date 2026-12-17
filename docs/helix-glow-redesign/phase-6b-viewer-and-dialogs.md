# Phase 6 (part 2): 3D card, selection colour, About dialog

## Summary

A smaller batch than planned, because most of these screens already picked up the new look from Phases 3 to 5 (tokens, buttons, cards, banners, dialog). What actually changed here: the selection highlight, one caption in the 3D card, and a look at the About dialog.

## What changed

- **Selection colour:** the plot ring, the 3D highlight sphere and the 3D label were hard-coded yellow (`#FACC15`), which is close to the "Uncertain" Evidence yellow. They now use the theme text colour (near-white in dark, near-black in light), so selection can't be mistaken for a clinical class. `viewer3d.js` hard-coded colours 7 → 3; the plot's one is gone.
- **3D card caption:** "Structure colours show AlphaFold's model confidence (pLDDT) or variant density. They are not a clinical class." (this was agreed in Phase 2).
- About dialog, banners, constraint and meaning panels, overview: viewed (About) or unchanged, see below.

## Screens I did NOT change, and why

- Constraint panel (pLI, LOEUF, Missense Z): these are scores, not shares of a whole, so a ring gauge would be decoration that implies a bounded percentage. Left as printed values with their explanations.
- "What this means" and Overview: text panels, already on the new cards and fonts.
- Folders and drag-and-drop (desktop app only): not looked at in this phase.
- pLDDT and density swatches keep their fixed hex values on purpose. They are AlphaFold's standard confidence colours and a data scale, not brand colours; the style guard still counts them as legacy items (9 of the 54 left).

## Evidence

[phase-6b/](phase-6b/): About dialog (dark, light), 3D card with a selected variant (dark, light), side panels (dark, light), plot with a selected variant (dark, light). Live public TP53 data. I looked at: 3D card (dark) and About (light). The others were generated, not viewed.

## Checks run

| Check                                                                   | Result                                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| ESLint, Prettier, style guard                                           | ran and passed (54 legacy items left)                               |
| Vitest                                                                  | ran and passed, 381                                                 |
| Web build                                                               | ran and passed; CSS 26.40 kB (6.31 gzip), JS 227.76 kB (79.89 gzip) |
| Playwright web e2e                                                      | ran and passed, 73/73 (8.7 min)                                     |
| Contrast of selection ring vs the pLDDT blue and orange backbone, in 3D | not measured; looked fine by eye in one screenshot only             |
| Keyboard, zoom, Plain mode, desktop webview, folders                    | not run                                                             |

## Problems / risks

- The About dialog's "Data used" section is empty until a gene has been opened (pre-existing behaviour, not changed).
- Selection in 3D is a near-white sphere: it is clearly visible but large relative to thin loops.
- The dialog keeps its plain surface (no glass), to stay within the blur-layer budget and because text sits on it.

## Approval List

Unchanged.

## Needs from me

- Look at the 3D card and dialog screenshots.
- Tell me whether to continue with the remaining items (folder screens, banners with real warnings, empty/error states on real flows) or move to Phase 7 (motion, microcopy, README).
