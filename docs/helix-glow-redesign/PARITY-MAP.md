# Feature parity map

Every feature that must work exactly as before. Phase 9 ticks a row only when a check I ran covers it (web e2e 73/73, browser checks). `[ ]` = not verified by me after the redesign, see the Phase 9 report.

## Home and search

- [x] P01 Search a gene symbol (Enter to submit, max 20 chars, validation message in `#search-error`)
- [x] P02 "Try" example chips (BRCA1, TP53, CFTR, MLH1)
- [x] P03 "Recent" search chips (stored in preferences)
- [ ] P04 Brand button returns to home
- [ ] P05 "Explore a gene" welcome card
- [ ] P06 Saved genes grid: Open / Refresh / Delete / Folders... per gene
- [x] P07 Sort saved genes (recent, name, size, oldest)
- [x] P08 Delete all (confirm step)
- [ ] P09 Storage line ("N saved genes, X MB")
- [ ] P10 Empty library message
- [ ] P11 New folder / rename / delete folder (name dialog, delete dialog)
- [ ] P12 Nested folders and breadcrumbs
- [ ] P13 Move gene to folders ("Folders..." dialog)
- [ ] P14 Drag and drop genes and folders
- [ ] P15 Saved list survives restart (desktop preferences file / browser localStorage)

## Gene page

- [ ] P16 Gene header (symbol, protein name, UniProt/AlphaFold/ClinVar/gnomAD links)
- [x] P17 "Data fetched" time and Refresh data button; out-of-date notice after 7 days
- [ ] P18 External links open in the system browser on desktop (allowlist only)
- [x] P19 Gene overview card with expandable text (Show more)
- [ ] P20 Four summary cards, each with its n of N; "Why were variants skipped?" disclosure
- [x] P21 3D structure renders (AlphaFold PDB, lazy-loaded 3Dmol)
- [x] P22 Colour modes: pLDDT, pathogenic density, plain gray
- [x] P23 Show benign / show VUS and conflicting toggles
- [x] P24 Reset view, Spin, Fullscreen, Save PNG
- [ ] P25 pLDDT, density and variant legends
- [x] P26 Click a sphere selects the variant; label shown
- [ ] P27 "Text version of the 3D view" disclosure
- [ ] P28 Gene constraint card (pLI, LOEUF, missense Z with explanations)
- [ ] P29 "What this means" summary sentences + disclaimer
- [ ] P30 Selected variant card (class, ClinVar label, review status, AF "x of y", match method, pLDDT, ClinVar link)
- [x] P31 Lollipop plot (class shapes, height = -log10 AF, hollow = unknown)
- [x] P32 Plot: drag to zoom, Reset zoom, VUS toggle, pLDDT strip
- [ ] P33 Plot click selects a variant; tooltip content
- [x] P34 Variant table renders with class pills (glyph + label)
- [x] P35 Text filter
- [x] P36 Classification and rarity filter chips
- [x] P37 "Only numbering OK" toggle
- [x] P38 Sort by column
- [x] P39 Pagination (50 per page, Previous/Next, "Showing x-y of N")
- [x] P40 Row click selects variant; Export CSV

## Shell, states, desktop

- [x] P41 About dialog (limitations, open/close, focus return)
- [x] P42 About: data versions and fetch times (provenance list)
- [ ] P43 Banners (info, warning, error), capped-load notice, cache-cleared notice
- [ ] P44 Per-panel skeleton, error and empty states
- [ ] P45 Light/dark toggle, saved preference, follows OS on first run
- [ ] P46 Footer: environment label + disclaimer
- [ ] P47 Shortcuts: Ctrl/Cmd+K focus search, Ctrl/Cmd+D theme, Ctrl/Cmd+E export CSV (web); desktop menu actions (Export CSV, Export PNG, Focus Search, Toggle Dark Mode, cache cleared)
- [ ] P48 Skip link and keyboard access to every control
- [x] P49 Reduced-motion respected
- [ ] P50 Strict CSP unchanged (no inline styles/scripts, no remote assets)
- [ ] P51 Mobile layout (390 px) still usable
