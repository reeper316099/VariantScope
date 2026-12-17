# Phase 3: Foundations

Direction chosen: **Glass Lab base + Deep hero**. For the two questions you didn't answer I used my recommendations: **Inter + IBM Plex Mono** fonts, and **AlphaFold's pLDDT colours kept** (with a "model confidence, not a class" caption to come in Phase 6). Tell me if you want either changed.

## Summary

- Replaced the old tokens with the Helix Glow token system (both themes), split so that only `accent.css` differs between apps.
- Bundled Inter and IBM Plex Mono (104 kB, 5 files), added the glass, aurora, glow and Evidence-badge CSS with solid fallbacks and a Plain-mode off switch.
- **Layouts are unchanged.** The whole app is re-coloured and re-fonted through the new tokens; old token names keep working through `legacy.css`.
- Added a style guard (`scripts/check-styles.mjs`) and a contrast test that reads the real CSS.
- Found and fixed three problems along the way (see "Fixes beyond the plan").

## What changed

New files in `src/styles/`:

| File           | Purpose                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `fonts.css`    | `@font-face` for Inter (400/600/700) and IBM Plex Mono (400/600), local files, latin subset                       |
| `tokens.css`   | surfaces, text, glass, Evidence palette, rarity ramp, spacing scale, radii, motion. **Same file in every app**    |
| `accent.css`   | the strand accent (VariantScope = Helix Teal `#2DD4BF` dark / `#0B7C6D` light). The only per-app file             |
| `effects.css`  | `.glass` (blur with solid fallback), `.solid`, `.glow`, aurora backdrop (a `body::before`, no markup), Plain mode |
| `evidence.css` | Evidence badge (`.ev`, shape + label + colour), rarity badges, class pills                                        |
| `legacy.css`   | old names (`--bg`, `--border`, `--accent-ui`) pointing at the new tokens; to be deleted by Phase 6                |

Changed: `base.css` (Inter, `--focus` ring, thin scrollbars, mono helper), `components.css` (old pill colours removed, legend swatches use Evidence tokens), `main.js` (CSS imports), `lollipop.js` and `viewer3d.js` (class colours now read the Evidence tokens), `index.html` (legend wording), `ci.yml` (+ style check), `package.json` (+ `check:styles`, `contrast` scripts), `contrast.test.js` (rewritten).
New elsewhere: `scripts/check-styles.mjs`, `scripts/style-baseline.json`, `scripts/lib/contrast.mjs`, `scripts/contrast-report.mjs`, `THIRD-PARTY-LICENSES.md`, `src/assets/fonts/` (5 woff2 + 2 OFL licence texts).

## Fixes beyond the plan (found while wiring tokens)

1. **Rarity badges were coloured like "pathogenic".** In the old CSS the `absent` and `ultra-rare` frequency badges used the red pathogenic tint, so a rare variant of _any_ class looked alarming. Rarity now has its own teal-to-violet scale (never the evidence colours), and the bucket name is always printed.
2. **The 3D view would not have recoloured its spheres on a theme switch** once colours became theme tokens (only the background updated). It now restyles on theme change.
3. **Legend wording went stale.** The page said "red spheres", "green" and "gray", but the new Evidence colours are orange-red / blue / yellow. I removed the colour names from `index.html` (the swatch and shape already show it). This is a small copy change: please OK it.

## Evidence

After-Phase-3 screenshots (public example genes BRCA1 and TP53): [phase-3/](phase-3/). Compare with [before/](before/). These were captured before fix 3, so the legend text in them still says "red spheres".

## Checks run

| Check                                                  | Result                                                                                                                                                                                                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint                                                 | ran and passed                                                                                                                                                                                                                                        |
| Prettier (`--check .`, same as CI)                     | ran and passed                                                                                                                                                                                                                                        |
| Style guard (`node scripts/check-styles.mjs`)          | ran and passed; I also added a bad rule on purpose and it failed with 4 messages, then reverted                                                                                                                                                       |
| Vitest                                                 | ran and passed: 21 files, 368 tests (was 332; the contrast test grew from 30 to 68 cases)                                                                                                                                                             |
| Web build                                              | ran and passed. CSS 17.96 kB (4.90 gzip), was 13.15 (3.67); app JS 222.42 kB (was 222.40); +104 kB of fonts (lazy via `font-display: swap`); 3Dmol unchanged                                                                                          |
| Playwright web e2e, 73 tests, live APIs                | ran and passed: 73 of 73 (8.6 min)                                                                                                                                                                                                                    |
| Contrast, both themes, real CSS                        | ran and passed: 34 pairs per theme, all above threshold (below)                                                                                                                                                                                       |
| Desktop (Go) build and hidden self-test on macOS       | ran and passed: the Go app built with the new CSS and fonts and the hidden navigation self-test passed (PASS). **Not verified:** that the fonts actually render inside the desktop webview (that test does not check fonts); Windows and Linux builds |
| Windows and Linux webviews                             | not run (CI only; push needed)                                                                                                                                                                                                                        |
| Keyboard, 200% zoom, no-GPU performance, Plain-mode UI | not run yet                                                                                                                                                                                                                                           |

### Contrast (real CSS; text 4.5:1, UI parts 3:1)

| Pair                                             | Dark          | Light            |
| ------------------------------------------------ | ------------- | ---------------- |
| text on card                                     | 14.9          | 17.0             |
| text on glass, plain page behind                 | 15.8          | 16.7             |
| text on glass over a bright accent blob (stress) | 12.0          | 14.7             |
| muted text on that blob                          | 6.8           | 6.3              |
| primary teal as text on card / on page           | 9.1 / 10.5    | 5.1 / 4.8        |
| button label on primary fill                     | 9.2           | 5.1              |
| focus ring on page                               | 13.4          | 5.4              |
| control border on card / raised card             | 4.4 / 3.9     | 3.6 / 3.3        |
| Evidence icon (weakest step) on badge            | 3.65 (benign) | 3.54 (uncertain) |
| Run `npm run contrast` for the full tables.      |

## What is not done yet (on purpose)

- The new `--control-border` token exists and passes 3:1, but **no component uses it yet** (Phase 4). Inputs and buttons still use the old hairline border.
- The Evidence badge (`.ev`) and the aurora/glass classes exist but **no screen uses them yet**. The table pills are restyled to the three class groups only; per-class badges (6 colours) arrive in Phases 4 and 6.
- **85 hard-coded colours and spacing values remain** (components.css 28 colours + 33 spacing, palette.js 16, viewer3d.js 7, lollipop.js 1). The guard blocks any growth; they go away as screens are migrated.
- Header is still the old teal gradient bar (Phase 5). Selected-variant ring in the plot and 3D view is still a hard-coded yellow `#FACC15`, close to the "uncertain" yellow; needs a different cue (Phase 6).
- Noise grain skipped (optional in the spec). Sequence base tints skipped: this app never shows raw sequence.
- Plain mode: the CSS hook is `html[data-effects='off']` (also triggered by the OS settings `prefers-reduced-transparency` and `prefers-contrast: more`). There is no setting to turn it on in the app yet; that is on the Approval List.
- Helix art SVG kit starts in Phase 5 with the hero.

## Parity Map

No rows ticked yet (visual changes only; all 73 e2e tests pass, which covers the behaviour rows). Visual rows are verified in Phase 9.

## Decisions and why

- Kept legacy token names alive through `legacy.css` so one screen at a time can be migrated without a big-bang change.
- The style guard is a ratchet (counts may only go down) instead of failing on today's 85 items, so it can be turned on in CI now.
- Evidence colours are used for the plot, 3D spheres, swatches and pills only; brand colours cannot be used on evidence selectors (guard enforces).
- Inter and Plex are latin-subset only; symbols like ▲ ● ≥ fall back to the system font. Fine for now; worth checking on Windows.

## Problems and risks

- **Look is not final.** The new tokens sit on the old layout, so the header gradient and white pill search clash a little with the new navy page. Phase 5 replaces the header.
- Benign classes are now **blue** (were green); the plot is dominated by blue below the line. By design (colourblind-safe), but different from what users have seen.
- Fonts: not directly verified in any desktop webview (the macOS self-test only checks navigation). Windows WebView2 and Linux WebKitGTK are unverified until CI runs.

## Approval List updates

- New: Plain-mode switch (setting) to drive `data-effects='off'`.
- New: legend wording change in `index.html` (done, needs your OK).
- Still open from before: disclaimer wording (keep as is), reduced-effects setting, jump-to palette, "not in gnomAD" copy, showing ClinVar's exact label beside merged classes.

## Needs from me

1. OK the legend wording change (above).
2. Push the branch so CI can test Windows, Linux and macOS desktop builds with the new fonts? (Recommended; it also runs the Windows desktop e2e.)

## Next phase

Phase 4: component kit (buttons, inputs, selects, switches, tabs, dialogs, toasts, cards, badges, gauges, table styles, skeletons, empty and error states) in all states, with a dev-only component gallery in both themes and Plain mode.
