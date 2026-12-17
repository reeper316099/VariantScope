# Phase 2: Three mockups

All mockups use **synthetic demo data** (fake gene "DEMOA1", fake variants) and are labelled as such on screen. Source files live in `scratch/helix-glow/` (gitignored: `build.mjs` generates the HTML). Screenshots are in [phase-2-mockups/](phase-2-mockups/).

## Summary

- Built three standalone mockups, each with 3 views (Atlas, Variant table, Gene page with a track) in dark and light: 18 screenshots + a colourblind sheet.
- **Recommendation: a mix. Glass Lab's structure + Bioluminescent Deep's atmosphere on the hero only** (details below).
- Verifying the spec's starting colours **found two real problems, now fixed in the mockups**:
  1. Light-theme teal `#0E8F7E` fails 4.5:1 as text and as a button fill (4.00:1 on white, 3.73:1 on the page background). Changed to `#0B7C6D` (5.10 / 4.75).
  2. The spec's Evidence colours were **not distinguishable in grayscale**, and in the light theme all five had almost the same lightness (grayscale colour difference ΔE 0.4). I re-derived each step at the same hue with a spaced lightness ramp.
- **Two of the three mockups break the "at most 3 blur layers" budget** (6 on the Atlas page). Only Glass Lab meets it.

## What the mockups show

|                                    | Bioluminescent Deep                                | Glass Lab                                           | Aurora Day                             |
| ---------------------------------- | -------------------------------------------------- | --------------------------------------------------- | -------------------------------------- |
| Default theme                      | dark                                               | dark                                                | light                                  |
| Mood                               | full atmosphere: aurora, glow, drifting helix hero | calm: flat gradient, solid cards, glass header only | light-first: pale aurora, soft shadows |
| Fonts                              | Sora (UI) + JetBrains Mono                         | Inter (UI) + IBM Plex Mono                          | Plus Jakarta Sans + JetBrains Mono     |
| Corners                            | 20 px cards                                        | 14 px cards                                         | 22 px cards                            |
| Glow                               | selected card, primary button, ring gauges         | none (selected edge only)                           | none in light; ring glow in dark       |
| Helix                              | hero (slow drift, 24 s), logo, empty state         | hero faint and static, logo                         | hero, logo, empty state                |
| Blur layers on screen (measured)   | Atlas 6, table 1, gene page 5                      | 1, 1, 1                                             | Atlas 6, table 1, gene page 5          |
| Fonts loaded (woff2, latin subset) | 86 kB (4 files in use)                             | 100 kB (4 in use)                                   | 77 kB (4 in use)                       |
| Mockup HTML size                   | 56 kB                                              | 56 kB                                               | 56 kB                                  |

Fonts were fetched from the `@fontsource` npm packages into `scratch/` only (not added as a dependency). All five families are **OFL-1.1** licensed; the licence texts are saved in `scratch/helix-glow/licenses/`. Bundling in the real app will need your OK (it adds ~80-100 kB) and a `THIRD-PARTY-LICENSES.md` entry. I declared the 600-weight mono but nothing uses it, so the real app would ship fewer files.

**Decorative vs functional.** Decorative: aurora, helix art, glow, glass blur, noise. Functional: evidence pills (icon + label + colour), ring gauges (each prints its number and "n of N"), source chips, the disclaimer line, the track and its legend. Nothing decorative carries meaning.

## Palette and contrast (script-verified, `scratch/helix-glow/analysis.mjs`)

WCAG ratios. Text needs 4.5:1, UI parts 3:1.

| Pair                                                          | Dark               | Light              |
| ------------------------------------------------------------- | ------------------ | ------------------ |
| text on page / card / raised card                             | 17.2 / 14.9 / 13.4 | 15.8 / 17.0 / 15.4 |
| muted text on page / card / raised card                       | 9.8 / 8.5 / 7.6    | 6.8 / 7.3 / 6.7    |
| text on glass (normal background)                             | 15.8               | 16.7               |
| text on glass over a bright teal blob (stress test, 35% teal) | 12.0               | 14.7               |
| muted text on glass over that blob                            | 6.8                | 6.3                |
| primary (teal) as text on card                                | 9.1                | **5.1** (was 4.0)  |
| button label on primary fill                                  | 9.2                | **5.1** (was 4.0)  |
| secondary violet as text on card                              | 5.2                | 5.9                |
| pink accent as text (tiny highlights only)                    | 7.2                | 5.1                |
| focus ring vs page / card                                     | 13.4 / 11.6        | 5.4 / 5.8          |

All text pairs pass. Findings and caveats:

- **Input and card borders use `--hairline`, which is only 1.4-1.5:1** against the card. That is fine for decorative dividers but fails the 3:1 rule for form-control borders. The real app needs a separate stronger "control border" token. Not yet fixed in the mockups.
- The glass stress test uses my own worst case (35% teal blob); the real mockups use 16-18%, so real contrast is higher than shown. A real check on the shipped CSS comes in Phase 3/9.

### Evidence palette: adjusted values (replaces the spec's starting values)

| Step                   | Icon              | Dark      | Light     |
| ---------------------- | ----------------- | --------- | --------- |
| Pathogenic             | solid triangle    | `#F46141` | `#AE3100` |
| Likely pathogenic      | outlined triangle | `#F29E42` | `#B4530A` |
| Uncertain significance | diamond           | `#FCE981` | `#9D7D19` |
| Likely benign          | outlined circle   | `#95D3FE` | `#00527F` |
| Benign                 | solid circle      | `#2B79E8` | `#003693` |
| Conflicting / other    | square with dash  | `#9AA6C7` | `#5A6788` |

Icon colour vs pill background (needs 3:1): dark 3.7-12.5, light 3.5-9.8, all pass. The label text is always the normal text colour, never the evidence colour.

**Colourblind and grayscale check** ([sheet image](phase-2-mockups/evidence-cvd.png); simulation = Machado 2009 matrices at full severity; "min ΔE" = smallest colour difference between any two of the five clinical steps, where about 10+ is clearly different and under about 5 is hard to tell apart):

| View         | Dark min ΔE | Light min ΔE                             |
| ------------ | ----------- | ---------------------------------------- |
| normal       | 35.4        | 15.0                                     |
| deuteranopia | 12.9        | **5.6** (likely pathogenic vs uncertain) |
| protanopia   | 23.0        | 11.5                                     |
| tritanopia   | 27.7        | 10.1                                     |
| grayscale    | 8.2         | 6.7                                      |

The light theme under deuteranopia is the weak spot (orange vs gold look alike). That is why every step also has its own **shape and text label**, so colour is never the only cue. Pathogenic and uncertain are not close in any view. I did not test on real people or with a dedicated simulator tool; this is a calculation.

## Screens (synthetic data)

|                                 | Dark                                                                                                                                                                                    | Light                                                                                                                                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Deep: Atlas / table / gene page | [atlas](phase-2-mockups/bioluminescent-deep-dark-atlas.png) · [table](phase-2-mockups/bioluminescent-deep-dark-table.png) · [gene](phase-2-mockups/bioluminescent-deep-dark-detail.png) | [atlas](phase-2-mockups/bioluminescent-deep-light-atlas.png) · [table](phase-2-mockups/bioluminescent-deep-light-table.png) · [gene](phase-2-mockups/bioluminescent-deep-light-detail.png) |
| Glass Lab                       | [atlas](phase-2-mockups/glass-lab-dark-atlas.png) · [table](phase-2-mockups/glass-lab-dark-table.png) · [gene](phase-2-mockups/glass-lab-dark-detail.png)                               | [atlas](phase-2-mockups/glass-lab-light-atlas.png) · [table](phase-2-mockups/glass-lab-light-table.png) · [gene](phase-2-mockups/glass-lab-light-detail.png)                               |
| Aurora Day                      | [atlas](phase-2-mockups/aurora-day-dark-atlas.png) · [table](phase-2-mockups/aurora-day-dark-table.png) · [gene](phase-2-mockups/aurora-day-dark-detail.png)                            | [atlas](phase-2-mockups/aurora-day-light-atlas.png) · [table](phase-2-mockups/aurora-day-light-table.png) · [gene](phase-2-mockups/aurora-day-light-detail.png)                            |

To open them live: `scratch/helix-glow/*.html` in a browser (add `?theme=light` or `?theme=dark`; use the Theme button).

## Recommendation

**Glass Lab as the base, with Deep's atmosphere only on the Atlas hero.**

- Glass Lab is the only one inside the performance budget (1 blur layer) and its table and track are the most readable. It matches "boringly clear in the foreground".
- Deep's helix hero and aurora are what make it feel special, so keep those on the home page only, plus glow on the selected card and primary button.
- Allow at most 3 blur layers: header, Atlas hero, gene-page header card. Stat cards and gauges become solid.
- Ship both themes. Aurora Day's soft-shadow light look is the model for the light theme.
- Fonts: **Inter + IBM Plex Mono** (100 kB) is the safest; Sora + JetBrains Mono (86 kB) looks more distinctive. Your call (question 1).

## Checks run

| Check                                                    | Result                                                               |
| -------------------------------------------------------- | -------------------------------------------------------------------- |
| Mockups load with no console errors (3 files, all views) | ran and passed                                                       |
| Fonts actually load from local files                     | ran and passed (`document.fonts` reports 4 loaded per mockup)        |
| Contrast script (both themes, glass stress test)         | ran and passed after the two fixes above; control-border gap noted   |
| Colourblind and grayscale calculation                    | ran; light/deuteranopia weak spot noted                              |
| Blur layer count per view                                | ran (Deep 6, Lab 1, Day 6 on Atlas: **two fail the budget**)         |
| Frame rate / no-GPU performance                          | **not run** (static screenshots only; needs the real app in Phase 9) |
| Keyboard walkthrough, 200% zoom, Plain mode              | **not run** (mockups only; Phase 9)                                  |
| Windows / Linux webviews                                 | **not run** (macOS Chrome only)                                      |
| App lint / tests / build                                 | not affected (no app files changed); not re-run                      |

## Originality and motion check

- **Originality:** the helix, logo, rings and layout are drawn from scratch (SVG generated by `build.mjs`). No logo, name, layout or colour signature from a real product, lab or institution. The logo is a generic double-helix; it was not compared automatically against any existing mark, only by my own review. Honest limit: a double helix is a very common symbol, so "similar to many" cannot be ruled out.
- **Motion and photosensitivity:** the only animation is the Deep/Day hero helix sliding sideways over 24 s (period 150 px), no flashing, no pulse; screenshots were taken with reduced motion on, and CSS turns all motion off under `prefers-reduced-motion`. No glow animation was built. The mockups have no Plain mode yet.

## Honesty notes found while building (apply to the real app too)

- **Frequency column copy:** I tried the proposal from Phase 0: "not in gnomAD" when the class is `absent`, and "not available" only when the lookup failed. It removes the "not available + absent" contradiction. Still needs your OK (Approval List item 7).
- **Sample size beside every frequency:** the mockup table prints "of 1,613,828" next to each AF. The real data has it (`gnomad.an`), so this is feasible without new data.
- **pLDDT colours vs evidence colours:** the pLDDT strip in the track uses AlphaFold's blue/cyan/yellow/orange, which sit near benign blue, likely-benign cyan and uncertain yellow. It is labelled "model confidence, not a class", but a quick glance can confuse them. Options: keep the AlphaFold convention with the label (what I mocked), or recolour the strip to a neutral teal-violet ramp. Needs your call (question 2).
- The mockups use inline `style=` for bar widths. The real app's CSP forbids that, so real code must use classes or SVG attributes.

## Parity Map

No rows ticked (mockups only; no app code changed).

## Decisions I made and why

- Re-derived the Evidence colours instead of keeping the spec's starting values, because the spec itself says to verify and adjust, and the originals failed the grayscale rule.
- Darkened the light-theme teal for contrast rather than keeping brand brightness.
- Measured blur layers instead of guessing; it changed the recommendation.

## Problems and risks

- Not tested on Windows or Linux webviews, where `backdrop-filter` can be slow or missing. Glass has a solid fallback in the CSS (`@supports`), but I only saw the blur path.
- The mockups are not interactive beyond tabs and the theme button.
- Light-theme deuteranopia gap (above) and the weak control-border contrast are open issues for Phase 3.

## Approval List updates

- New: ship Inter + IBM Plex Mono (or Sora + JetBrains Mono) as bundled fonts, with licence file entry.
- New: stronger "control border" token.
- Existing item 7 now has a concrete proposed wording ("not in gnomAD").

## Needs from me (ranked)

1. **Pick a direction:** my recommendation (Glass Lab base + Deep hero), one of the three as is, or a different mix.
2. **pLDDT strip:** keep AlphaFold's colours with the "model confidence, not a class" label, or recolour to a neutral ramp?
3. **Fonts:** Inter + IBM Plex Mono (safer) or Sora + JetBrains Mono (more distinctive)?

## Next phase

Phase 3 (foundations): `tokens.css`, base styles, bundled fonts, the glass recipe with fallback and off switch, Evidence palette and badge, a check script for hard-coded colours, and a contrast report on the real CSS. Layouts unchanged. Waiting for your pick.
