# Phase 0: Audit, mood study, metaphor map

No app files were changed. `npm ci` was run to restore `node_modules` (deleted in the earlier disk cleanup; it is gitignored).

## Summary

- VariantScope is one shared JS UI (vanilla JS + Vite, no framework) shown in a Go/Wails desktop shell and on GitHub Pages. A redesign touches `src/` only, so it covers both.
- The app has **one home screen and one gene results page**, not many screens. Several Helix Glow signature elements (sequence viewer, track viewer, entity pages for gene _and_ variant, command palette) have no direct equivalent, so they are adapted or dropped (see the table below).
- Baseline is green: lint clean, 326 unit tests pass, web build works.
- It already has several medical-honesty basics (footer disclaimer, "not available" helper, glyph + colour for classes, review status next to every class). Gaps are listed in the honesty audit.
- Biggest conflict with the prompt: the app's 3 clinical colours (red/green/grey), AlphaFold's pLDDT blue-to-orange palette and a red density ramp all sit close to the proposed Evidence palette. This needs a decision before Phase 3.

## Baseline (ran today, before any change)

| Check                                                                                   | Result                                                      |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `npx eslint .`                                                                          | ran and passed (exit 0)                                     |
| `npx vitest run`                                                                        | ran and passed: 20 files, 326 tests, 0.56 s                 |
| `npx vite build` (web)                                                                  | ran and passed in 0.39 s                                    |
| Playwright e2e (web, about 42 test definitions, some looped per gene, live public APIs) | not run (uses real network and a browser; Phase 1 decides)  |
| Go tests / desktop e2e                                                                  | not run (not touched by a UI-only redesign; CI covers them) |
| Typecheck                                                                               | not applicable (plain JS, no TypeScript)                    |

Bundle (web, `dist/web`, gzip in brackets):

- HTML 12.17 kB (3.38), **CSS 13.15 kB (3.67)**, app JS 222.40 kB (78.08), 3Dmol chunk 570.27 kB (162.63, lazy-loaded).
- Startup time not measured yet: `scripts/bench-desktop.mjs` exists for the desktop app; will run in Phase 1.

## 1. Audit

**Stack and styling.** Vanilla JS modules (`src/main.js` 630 lines, `src/ui/*`, pure logic in `src/core/*`), plain CSS in 3 files: `tokens.css` (58 lines), `base.css` (94), `components.css` (975). Theme is `[data-theme='dark']` on `<html>`, switched by `src/ui/theme.js`. Fonts are `system-ui` (nothing bundled). No icons library. Charts: Chart.js for the lollipop plot (canvas), 3Dmol for the structure (WebGL).

**Where strings live.** Static text in `src/index.html`; dynamic text in `src/ui/*.js`; the "What this means" sentences in `src/core/summaryText.js`.

**Screens and states.** (1) Home: "Explore a gene" card + "Your saved genes" library with folders, sort, drag and drop, delete. (2) Gene page: header, overview, 4 stat cards, 3D viewer, constraint, "What this means", selected variant, lollipop plot, variant table. (3) About dialog. (4) Banners (info/warn/error), per-panel skeleton/error states, empty states. Desktop adds a native menu (Export CSV, Focus Search, Toggle Dark Mode, Reload, Quit, clear cache).

**Security constraints that shape the redesign.** CSP is `default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:`. So: **no inline `style=` attributes, no remote fonts or images**; fonts must be bundled files; CSS-only effects are fine. Desktop pages have `connect-src 'none'`.

**Top 10 visual/structural problems (from the code and the shipped screenshots).**

1. Header is a teal-navy gradient bar with a white search pill; it clashes with the dark theme and has no identity (just text "VariantScope").
2. No navigation structure: Home vs gene page is a hidden state swap; no visible breadcrumb or "back to saved genes".
3. The gene page is one very long scroll (~4,800 px at 1400 wide); no in-page nav.
4. Header controls are text buttons ("About", "Theme"); the theme button has no icon or state.
5. Large empty area left of/below the 3D card when the right column is taller.
6. Stat cards are plain boxes; no hierarchy between the 4 numbers.
7. The variant table is dense and fine, but the "gnomAD AF" column shows `not available` next to an `absent` chip, which reads as a contradiction (see honesty audit).
8. Colours are hard-coded in 26 places in `components.css` and 27 in `src/ui/*.js` (canvas and WebGL can't read CSS tokens directly).
9. Type is the OS default font; sequence-like strings (p.Arg1699Trp, chr17:43,044,295) are not monospaced.
10. Light mode is a plain white/grey theme and the home page is mostly empty with two saved genes.

**Accessibility red flags.** Good already: `tests/unit/contrast.test.js` checks 15 token pairs per theme at 4.5:1; focus ring 3 px; skip link; reduced-motion rule; text version of the 3D view and plot data. Gaps: no contrast check for text on any gradient/glass (none exists yet); header gradient text/links never contrast-tested; 3D/plot canvases rely on legends with shapes (good) but pLDDT bands are colour-only (the legend text names them).

**Current network behaviour (must stay unchanged).** Web build connects only to the allowlisted API hosts (UniProt, AlphaFold, NCBI, gnomAD); the desktop page makes no network calls (Go fetches). No analytics, no remote fonts or images. A redesign must add none.

**Data handled.** Public reference data only (ClinVar, gnomAD, UniProt, AlphaFold). No user-loaded files; the only local data is the cached public responses and saved-gene list. So the "user-loaded data" privacy rule has nothing to apply to, but the no-new-network rule does.

## 2. Mood study

No `reference/helix-moodboard/` folder exists. The spec in the prompt is used as written, with the adaptations below. Nothing to adjust.

## 3. Metaphor map

See [METAPHOR-MAP.md](METAPHOR-MAP.md).

## 4. Medical-honesty audit (report only, nothing fixed)

Where the app shows a clinical class, frequency, score, date or coordinate, and what provenance is there today:

| Item                                     | Where                                               | Provenance shown today                                                                                 | Gap / concern                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ClinVar class (6 values)                 | table pill, plot tooltip, selected card, 3D spheres | ClinVar's own label in tooltip/selected card ("ClinVar says: ..."); review status in table             | **The app re-labels.** `normalizeClassification` (`src/core/parse.js:88`) turns "Pathogenic/Likely pathogenic" into "Pathogenic", "Uncertain significance" into "VUS", "Conflicting ..." into "Conflicting". The raw label is kept (`clinvarLabel`) and shown on hover/selection but the table pill shows the normalized one. The Helix Glow rule says classes must show exactly as the source reports them. Behaviour is frozen, so options: keep the normalised pill and always print the raw label next to it, or approve a display change. **Needs your decision.** |
| ClinVar release/date                     | About dialog                                        | fetched time only ("NCBI E-utilities", fetched date)                                                   | ClinVar release date is not tracked; the app only knows when it fetched. Shown as "fetched", which is honest.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| gnomAD AF                                | table, plot, selected card                          | dataset id + genome (GRCh38) in About; selected card prints "13 of 1,613,828" (count of allele number) | **Table column shows AF without sample size.** The denominator exists in data (AN) but only the selected card prints it. Rarity bucket thresholds are in the legend.                                                                                                                                                                                                                                                                                                                                                                                                    |
| "not available"                          | `format.js` `NOT_AVAILABLE`, table, tooltips        | n/a                                                                                                    | Used correctly and consistently. Concern: AF column says `not available` beside an `absent` chip. Both are true (not in gnomAD vs frequency has no value) but it reads as a contradiction. Copy-only fix, goes on the Approval List.                                                                                                                                                                                                                                                                                                                                    |
| Percentages in stat cards                | 4 cards + "What this means"                         | numerator and denominator printed ("227 of 1,440 analysed variants")                                   | Good.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Genomic coordinates                      | overview card                                       | chr, start-stop, strand, **GRCh38 printed**                                                            | Good on the overview. Not repeated in the variant table (table has no coordinates).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| pLDDT                                    | table, selected card                                | band names printed                                                                                     | Good; it is a model confidence, not a clinical class.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Gene constraint (pLI, LOEUF, missense Z) | side card                                           | gnomAD transcript printed in the footnote                                                              | Good; each value has a plain-English explainer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Capped load (1,500 of 6,506)             | info banner                                         | printed                                                                                                | Good: uncertainty shown, not hidden.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

**Wording that could read as advice/diagnosis (report only).** The app already says "not a diagnosis or medical advice" in the footer, About, and "What this means". I found no "risk", "safe", "harmless" or treatment language in `src/`. The phrase "Pathogenic variant density" and "disease-linked protein changes" are descriptive. No changes proposed.

## 5. Real numbers available for hero stats and gauges

Real, from the app today: saved genes count, folder count, total saved size (the home page already prints "2 saved genes, 10.9 MB"), per-gene variants analysed, per-gene % pathogenic/likely pathogenic with its denominator, per-gene "data fetched" date, app version.
Would require invented data (so **not** used): "variants indexed in the world", total genes in ClinVar, any score or progress ring without a real denominator.
Real bounded values that can honestly get ring/bar gauges: pathogenic share (n of N), pathogenic in confident pLDDT regions (n of N), pathogenic absent or ultra-rare (n of N), pLDDT confidence per variant. (Gene constraint values are not bounded percentages, so they get plain numbers.)

## 6. Fit of the signature elements

| Element                         | Fit                                                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Atlas/home hero with real stats | Yes: home with library stats; hero search; recent genes                                                                                       |
| Glass rail + slim header        | Adapt: a slim glass header; a side rail is probably overkill for 2 screens. Proposal: header with Home, About, Theme, source chip, disclaimer |
| Command palette (Ctrl/Cmd+K)    | Partly exists: Ctrl/Cmd+K focuses search. Upgrade to jump-to (genes you've saved + actions) is **new behaviour** → Approval List              |
| Entity page template            | Yes, for the gene page (glass header card, sticky in-page section nav). There is no variant page (variant = selected card)                    |
| Evidence badge + legend         | Yes (the pill and legends already exist)                                                                                                      |
| Variant table                   | Yes (sorting/filtering/paging unchanged)                                                                                                      |
| Sequence viewer                 | **No equivalent** (no sequence is shown). Drop; keep monospace for protein-change strings                                                     |
| Track viewer                    | Closest is the lollipop plot + pLDDT strip. Restyle only, canvas                                                                              |
| Population frequency panel      | Part of the selected-variant card and table column; restyle, add the denominator where the data has it                                        |
| Gauges                          | Yes, for the 3 stat-card percentages (each already has n of N)                                                                                |
| States, Settings/About          | States yes. There is no Settings screen; About exists (add data sources/licences there)                                                       |
| Helix art kit                   | Yes (original SVG mark, loader, empty state)                                                                                                  |

## 7. Decisions I made for blank Brief lines

- App: VariantScope. Stack: Vanilla JS + Vite (shared by the Go/Wails desktop app and the web site). Real numbers: from section 5. Data: public reference only.
- Accent: **Helix Teal** (#2DD4BF). The app already uses a teal secondary (#14b8a6), so it is a natural fit.
- Intensity: B (full Helix Glow). Light and dark: dark "Deep Sea" + designed light "Daylit Lab".
- Must keep: the two themes and their saved preference, all shortcuts, the pLDDT colours (see question 1). Must NOT do: no new dependencies, no custom title bar (not asked, and the Wails window frame is native).
- Platforms: Windows, macOS, Linux (via the three system webviews). I can only test on this Mac (WKWebView) locally; Windows/Linux visuals are only verified by CI (desktop e2e on Windows), not by eye.

## 8. Approval List (nothing built until you say yes)

1. Disclaimer wording: the app already says "Educational use only. Not medical advice." (footer, About, summary). Proposal: keep that exact wording and just make it persistent in the new header/footer. No new text unless you want it.
2. Plain mode (no glass/blur/glow/gradients, system fonts, high contrast): needs a setting → new behaviour.
3. Reduced-effects setting separate from the OS "reduce motion": new behaviour.
4. Jump-to palette upgrade (saved genes + actions): new behaviour.
5. Colourblind check mode / legend helper: new behaviour; recommended as a dev-only script instead of an app feature.
6. Shared `tokens.css` with a per-app accent block: build-only, no behaviour change; recommended.
7. Copy fix for the AF column ("not available" next to "absent").
8. Classification display (re-labelling concern above).

## 9. Questions (max 3, ranked)

1. **Evidence colours vs existing colours.** Adopt the fixed Evidence palette (5 steps + grey, with icon + label) in the table, plot, 3D spheres and legends? That changes benign from green to blue and splits "Pathogenic" from "Likely pathogenic" by colour. It is presentation only, but it changes what users have seen. Recommended: yes.
2. **Classification labels.** Keep the app's merged pill (e.g. "Pathogenic/Likely pathogenic" shows as "Pathogenic") but always print ClinVar's exact label beside it, or leave as is? Recommended: print the exact label (display only; the data stays the same).
3. **pLDDT and density colours.** pLDDT uses AlphaFold's standard blue/cyan/yellow/orange; density uses a yellow-to-dark-red ramp. Both sit near the Evidence colours. Recommended: keep pLDDT as the AlphaFold standard (it is a published convention, with labelled legend) but add a "confidence, not a diagnosis" caption; change density to the teal-to-violet magnitude ramp. OK?

## Problems and risks

- Hidden risk: 3Dmol (WebGL) and Chart.js (canvas) cannot use CSS variables or backdrop-filter; their colours need a small JS token bridge (`cssVar()` already exists in `src/ui/palette.js`).
- `style-src 'self'` forbids inline styles, so any glow/gradient must be class-based CSS (fine) and any dynamic width (gauges) must use classes or SVG attributes, not `style=`.
- Glass must not sit over the WebGL canvas or the table: only header, home cards, and the gene header card.
- Only macOS WKWebView can be checked by me; backdrop-filter behaves differently on WebKitGTK. Fallbacks are in the plan.
- Screenshots of BRCA1/TP53 use real public ClinVar/gnomAD data, not personal data; fine under the rules, but I will label them as public example genes.

## Parity Map

Written in [PARITY-MAP.md](PARITY-MAP.md): 51 rows, none ticked yet.

## Next phase

Phase 1 (safety net): decide whether to run the Playwright web tests as the baseline (needs real network), add a "missing values read not available" test using the existing fixtures, measure startup, and record all of it. **Waiting for your "go" and answers to the 3 questions.**
