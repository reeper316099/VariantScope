# Phase 4: component kit

## Summary

The reusable pieces are built and restyled with the Helix Glow tokens: buttons, inputs, selects, switches, chips, tabs, menus, tooltips, dialogs, drawers, toasts, cards (glass and solid), Evidence badges, ring gauges, progress, frequency mini-bars, tables, skeletons, empty/error states and code blocks. A dev-only gallery shows each one in every state, in dark, light and Plain mode. Screens are not redesigned yet (that is Phases 5 and 6), so the app looks mostly like before but with new controls.

## What changed

- **Existing components restyled in place** (same class names, layout unchanged): `.button` (+ primary, ghost, danger, loading), `.input`/`select` (visible `--control-border`), `.chip` (selected = brand fill), `.card`, `.dialog` (the two duplicate definitions merged into one), table header, selected row (now brand teal bar instead of a yellow that looked like "uncertain"), banners, tooltip.
- **New CSS** in `src/styles/kit.css`: switch, tabs, menu, tooltip, drawer, toast, progress, ring gauge, frequency bar, empty/error state, helix colours, code block.
- **New helpers:** `src/ui/evidence.js` (badge = shape + label + colour), `src/ui/gauge.js` (ring, always prints the number and "n of N"; "not available" when there is no denominator), `src/ui/freqbar.js` (no bar when AF is missing), `src/ui/helix.js` (original helix art and logo mark), `src/core/frequency.js` (shared scale), `svgEl` in `dom.js`.
- **Plain mode** now also switches to system fonts and stronger borders.
- **Dev gallery:** `src/gallery.html` + `src/gallery.js` + `src/styles/gallery.css`; `scripts/gallery-shots.mjs` screenshots it with forced hover/pressed/focus states. It is not in the production build (checked: `dist/web` has no gallery, `index.html` does not mention it).
- No new dependencies.

## Evidence

Screenshots in [phase-4-gallery/](phase-4-gallery/): `gallery-dark.png`, `gallery-light.png`, `gallery-plain-dark.png`, `gallery-plain-light.png`. All data is synthetic (gene "DEMOA1", made-up variants).

## Checks run

| Check                                                         | Result                                                                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint                                                        | ran and passed                                                                                                                        |
| Prettier `--check .`                                          | ran and passed                                                                                                                        |
| Style guard (hard-coded colours/spacing)                      | ran and passed; baseline dropped 85 → 66 legacy items (components.css colours 28→19, spacing 33→28)                                   |
| Vitest                                                        | ran and passed, 378 tests (was 368; +10 in `tests/unit/kit.test.js`: evidence classes unique, gauge "not available", frequency scale) |
| Web build                                                     | ran and passed; CSS 17.96 → 24.96 kB (4.90 → 6.09 kB gzip); app JS unchanged at 222.42 kB                                             |
| Playwright web e2e                                            | ran and passed, 73/73 (8.5 min, live APIs, headless Chrome)                                                                           |
| Keyboard focus on gallery                                     | ran and passed: 52 focusable elements, each shows a ring ≥2 px and has an accessible name, dark and light                             |
| Gallery screenshots, 4 modes                                  | ran; I looked at dark, light and plain-dark. Plain-light was generated but I did not look at it                                       |
| Contrast script                                               | not re-run this phase; no tokens changed except one new `--scrim`                                                                     |
| Windows/Linux webviews, desktop fonts, 200% zoom, no-GPU, fps | not run                                                                                                                               |

## Parity Map

No row ticked. Screens are not rebuilt yet; tick-off starts in Phase 6. The existing e2e suite (73/73) is the safety net that the restyled controls still behave the same.

## Decisions

- Restyle by class name so no markup or behaviour changed.
- Selection uses the brand colour, never an Evidence colour; the row selection bar changed from yellow to teal for that reason.
- Ring gauge is used only for real bounded shares; the number and "n of N" are always printed.
- Frequency bar draws nothing when AF is missing, and a full bar for AF 0 (absent), matching the plot's height scale.
- Plain mode uses the existing `data-effects='off'` hook; there is no in-app switch yet.

## Problems / risks

- Gallery found stale layout issues (empty-state helix overflowing, skeleton collapsing); fixed with gallery-only CSS.
- 66 legacy hard-coded colour/spacing items remain (`palette.js`, `viewer3d.js`, `lollipop.js`, rest of `components.css`).
- Plot and 3D selection ring are still hard-coded yellow.
- `.glass`, `.ev` badges, gauges and frequency bars exist but are not used by real screens yet.
- Toast, drawer and menu are styled, but there is no JS behaviour (focus trap, positioning, auto-dismiss); that belongs with the screens that need them.
- The first CI run on PR #5 (Windows/Linux/macOS desktop) has not been reported to me yet.

## Approval List updates

No new behaviour added. Still open: Plain-mode setting, reduced-effects setting, jump-to palette, "not in gnomAD" copy, show ClinVar's exact label beside merged classes, colourblind helper, shared `tokens.css` export. New: toast/drawer/menu behaviour (only if a screen needs it).

## Needs from me

- Look at the four gallery screenshots and tell me if any component feels off (shape, spacing, glow strength).
- Say "go" for Phase 5.

## Next phase

Phase 5: shell and Atlas home (new header with source chip and disclaimer, Atlas hero with real stats, helix art). The jump-to palette would need your approval first.
