# VariantScope architecture

How the app is put together, written so you can explain it. Educational use only; not medical advice.

## The big idea

One codebase ships three ways:

| Way                         | What runs                             | Where the network calls happen          |
| --------------------------- | ------------------------------------- | --------------------------------------- |
| Desktop app (Go + Wails)    | The page in the system's web view     | **Go**, in the app itself (trusted)     |
| Web version (GitHub Pages)  | The same page in a normal browser tab | The **page itself**, with plain `fetch` |
| From source (`npm run dev`) | The same page on a local dev server   | The page itself                         |

The page code does not care which one it is in. It calls one function, `getJson` (`src/core/http.js`), and that function picks the path.

## Folder map

```text
src/
  index.html          the single page (search box, home page, results panels)
  main.js             wires everything together (search, home page, folders, menu events)
  core/               logic with no DOM: fetching, parsing, joining, stats, saving
  ui/                 drawing code: 3D viewer, plot, table, cards, home page, dialogs
  styles/             tokens.css (colours, spacing, motion), base/effects/accent.css, components.css, kit.css (switch, tabs, drawer, toast...), evidence.css (class colours), fonts.css, legacy.css (old names), gallery.css (dev only)
desktop/              the Go desktop app (Wails)
  main.go             opens the window: security header, single instance, window size
  app.go              the functions the page may call (bound by Wails)
  bridge/             wails-bridge.js: gives the page window.api (same shape on every system)
  fetcher.go          network calls for the page (allowlist, timeout, rate limit, size cap)
  allowlist.go        the four API hosts, https only (same lists as config/allowlist.js)
  cache.go            saved responses as files, one tag per gene
  preferences.go      the saved-genes list, folders, theme and recent searches (preferences.json)
  features.go, menu.go  Save dialog, opening links, the application menu
  selftest.go, e2e.go test hooks, off unless a test switches them on
  third_party/        patched copies of Wails and go-webview2 (see PATCHES.md)
config/               allowlist.js and csp.js, shared by the website build and the tests
tests/
  unit/               Vitest (logic, no browser)
  e2e/                Playwright: the website in Chrome, and the desktop app on Windows
scripts/              building and packaging the desktop app, self-tests, benchmarks, icons
.github/workflows/    ci.yml, pages.yml, release.yml
docs/                 this file, PUBLISHING.md, screenshots
```

The rule of thumb: `src/core` is plain functions that can be tested without a browser, and `src/ui` only draws what `core` gives it.

## What happens when you search a gene

```text
type "TP53"  ->  loadGene()  (src/core/pipeline.js)
   1. UniProt   gene symbol -> protein accession, sequence, name   (required)
   2. in parallel, each allowed to fail on its own:
        AlphaFold   structure file URL + confidence (pLDDT)
        ClinVar     variants (via NCBI E-utilities), up to 1,500
        gnomAD      allele frequencies + constraint scores (GraphQL)
        Overview    UniProt function/tissue text + NCBI Gene band + gnomAD position
   3. parse.js     turns each raw response into plain objects
   4. join.js      matches ClinVar variants to gnomAD variants
   5. stats.js     rarity buckets, density, summary numbers
   -> one result object  ->  panels draw it  ->  recordGene() saves it to the home page
```

Key decisions:

- **UniProt is required** because it gives the reference sequence that all residue numbers are checked against. If it fails the search fails.
- **The other sources can fail separately.** A failed source shows a warning on its own panel and the rest keeps working. Missing values say "not available"; nothing is estimated.
- **The join uses genomic coordinates first.** A protein-change fallback is used only when ClinVar has no coordinates and exactly one gnomAD variant has that change. If gnomAD could not be reached the rarity is `unknown`, never `absent`.
- **Numbering check.** Each variant's reference amino acid is compared with the UniProt sequence. Mismatches are never drawn, and a warning appears if fewer than 95% match.

## The gene overview

`src/core/overview.js` builds the "Gene overview" card from three requests, each allowed to fail on its own:

- **UniProt** (by accession): the curated Function and Tissue specificity text, and the NCBI Gene ID. Literature references like `(PubMed:123)` are removed; other notes such as "(By similarity)" are kept.
- **NCBI Gene** (by that ID, through ClinVar's rate-limited NCBI queue): the cytogenetic band (`17p13.1`) and other names.
- **gnomAD** (by symbol): full name, chromosome, start, end and strand on GRCh38.

It is a separate request from the main UniProt lookup on purpose, so genes saved before it existed still open offline. A part that fails leaves its fields empty and is listed on the card. The overview only throws (and the panel shows an error with Retry) if all three fail. Text is shown exactly as the source gives it; the app writes none of it.

## The single network function

`getJson(url, options)` in `src/core/http.js`:

- **Desktop:** calls `window.api.fetchJson`, which the bridge passes to Go (`desktop/fetcher.go`). Go checks the allowlist (four hosts, https only), applies a 20 second timeout, one retry, a 25 MB size cap and a per-host rate limit (NCBI 340 ms), refuses redirects, and saves the response to disk.
- **Browser:** plain `fetch`, plus a memory map and `localStorage` as the saved copy.

Both paths tag the saved copy with the gene ("group"). That tag is how the home page can size and delete one gene's data without opening files.

## Saved data and freshness

- Saved data **never expires**. It is shown at any age.
- After **7 days** it is labelled **Out of date** and offers **Refresh**. The app never refreshes behind your back.
- Refresh calls the same code with `noCache`, so it downloads again and replaces the saved copy.
- A failed refresh keeps the saved data on screen.

Where it lives:

| Data           | Desktop                                                     | Web                                    |
| -------------- | ----------------------------------------------------------- | -------------------------------------- |
| API responses  | files `api-cache/<GENE>~<hash>.json` in the app data folder | `localStorage`, keys `http:<GENE>:...` |
| Home page list | `preferences.json` item `vs:library` in the app data folder | `localStorage` key `vs:library`        |
| Folder layout  | `preferences.json` item `vs:folders`                        | **not used**                           |

The web version is limited to about 5 MB per site by the browser.

## The home page and folders

- `src/core/library.js`: the list of saved genes (summary per gene, sorting).
- `src/core/folders.js`: the folder layout. Pure functions only: each change returns a new state and never edits the old one.
- `src/core/folderStore.js`: loads and saves the layout. Everything read from storage goes through `sanitizeFolders`, which drops bad ids, loops and anything too deep.
- `src/ui/home.js` and `src/ui/dialog.js`: cards, breadcrumbs, dialogs, drag and drop.
- `src/main.js` applies a change, saves it and redraws.

Folder rules:

- A folder is **only a label**. No gene data is moved or copied.
- A gene can be in **several folders**; in none means the top level.
- Nesting is limited to 6 levels. A folder can't go inside itself or its own subfolders. Sibling names are unique.
- **Desktop only.** `main.js` returns no layout unless `isDesktop()` is true, so the web page shows the flat list and never reads or writes folder data.
- Deleting a folder keeps genes by default. "Delete folder and everything inside" deletes only genes that are in no other folder, and lists them first.

## Desktop security

| Rule                                                 | How                                                                                                   |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| The page can't reach the computer                    | It runs in the system web view with no Node.js; it can only call the few Go functions below           |
| Strict Content-Security-Policy, `connect-src 'none'` | The page can't make network calls; only Go can. The policy is in the page and also sent as a header   |
| Only the app's own page may call Go                  | Wails checks where each call comes from                                                               |
| Navigation and new windows blocked                   | Patched Wails on all three systems; only allowlisted https links open, and only in the system browser |
| Permissions denied                                   | Patched Wails: no camera, microphone, location or notifications (Wails allowed them all on Windows)   |
| No `eval`                                            | A build plugin removes the single `eval` inside 3Dmol                                                 |

`window.api` has six functions (`fetchJson`, `saveFile`, `openExternal`, `getAppInfo`, `listCache`, `deleteCache`) and the `preferences` store. Each checks its arguments, and Go checks every call again. `deleteCache` accepts only `"all"` or a short list of safe gene tags, and can only touch the `api-cache` folder. The patches are listed in `desktop/third_party/PATCHES.md`.

## The page: panels and selection

- Six panels (stats, viewer, constraint, meaning, plot, table) each have a state: loading, ready, empty or error.
- A small selection store keeps the 3D view, the lollipop plot and the table in sync: select a variant in one and the other two follow.
- 3Dmol (3D) and Chart.js (plot) are bundled from npm, with no CDN. 3Dmol loads lazily when a structure is first shown.
- Text always goes in with `textContent`, never `innerHTML`, so API data can't inject markup. No inline styles are written (the CSP forbids them).

## Build and release

- **Vite** builds three outputs: `dist/web` (Pages), `desktop/frontend/dist` (the desktop page, which Go embeds) and `dist/e2e` (adds test-only hooks, never shipped).
- **Wails** builds the Go app (`scripts/build-desktop-go.mjs`), and `scripts/package-desktop-go.mjs` makes the installers: a universal macOS `.dmg`, a Windows installer (NSIS) and portable `.exe`, a Linux `.deb` and `.tar.gz`, and the Microsoft Store `.msix`. They are **unsigned** (the Store signs its own copy).
- **ci.yml:** lint and unit tests, sharded browser tests, the Go app built, packaged, installed and self-tested on three operating systems, and the desktop end-to-end tests on Windows.
- **pages.yml:** builds the web version and deploys it to GitHub Pages.
- **release.yml:** pushing a tag like `v0.3.0` builds the installers on three operating systems and publishes a GitHub Release. The tag is the single source of the version. Never create the release by hand on GitHub's website.

## Testing

- **Unit (Vitest):** logic in `src/core` and `config/`, including the join, stats, cache, freshness, library and folders.
- **Go (`go test` in `desktop/`):** the allowlist, fetching (against a local fake server), saved data, preferences, the menu, saving files and the test hooks.
- **Browser (Playwright):** the web build in headless Chrome against the live APIs.
- **Desktop on Windows (Playwright through WebView2):** security checks, search through Go, menus, exports, saved genes, folders, offline mode, run against the real built app.
- **Desktop self-tests on all three systems:** the built app blocks navigation and loads TP53, with its window hidden (`scripts/selftest-desktop-go.mjs`).

## Known limits

- Only single-residue missense variants are plotted; other ClinVar records are counted but not drawn.
- Large genes load at most 1,500 ClinVar variants (pathogenic and benign first), so VUS and conflicting records are under-represented. The app says so on screen.
- Installers are unsigned, so Windows and macOS show a warning the first time.
- Windows and Linux builds, and the Intel half of the macOS app, are verified by GitHub Actions only.
- Playwright can't drive the macOS and Linux web views, so the full desktop end-to-end tests only run on Windows.
- The web version's storage is about 5 MB per site.

## Diagram

```mermaid
%% Generated by https://gitdiagram.com/reeper316099/variantscope
flowchart TD

subgraph group_workflow["Gene analysis"]
  node_search["Gene search<br/>[search.js]"]
  node_app["App orchestration<br/>[main.js]"]
  node_pipeline["Gene pipeline<br/>[pipeline.js]"]
  node_uniprot["Gene sequence<br/>[uniprot.js]"]
  node_alphafold["Structure data<br/>[alphafold.js]"]
  node_clinvar["ClinVar variants<br/>[clinvar.js]"]
  node_gnomad["gnomAD data<br/>[gnomad.js]"]
  node_overview["Gene overview<br/>[overview.js]"]
  node_join["Variant matching<br/>[join.js]"]
  node_parse["Data parsing<br/>[parse.js]"]
  node_stats["Variant statistics<br/>[stats.js]"]
end

subgraph group_data["Data and persistence"]
  node_http["HTTP adapter<br/>[http.js]"]
  node_cache[("Browser cache<br/>[cache.js]")]
  node_library["Saved gene library<br/>[library.js]"]
  node_folders["Gene folders<br/>[folders.js]"]
  node_freshness["Freshness rules<br/>[freshness.js]"]
end

subgraph group_presentation["Results interface"]
  node_cards["Summary cards<br/>[cards.js]"]
  node_viewer["3D structure view<br/>[viewer3d.js]"]
  node_plot["Variant plot<br/>[lollipop.js]"]
  node_table["Variant table<br/>[table.js]"]
  node_selection["Shared selection<br/>[selection.js]"]
  node_home["Saved genes home<br/>[home.js]"]
  node_palette["Visual encoding<br/>[palette.js]"]
end

subgraph group_desktop["Desktop runtime"]
  node_desktopbridge["Wails bridge<br/>[wails-bridge.js]"]
  node_fetcher["Go fetcher<br/>[fetcher.go]"]
  node_diskcache[("Desktop API cache<br/>[cache.go]")]
end

node_user(("Researcher"))
node_api{{"Public data APIs"}}

node_user -->|"enters gene"| node_search
node_search -->|"submits symbol"| node_app
node_app -->|"loads gene"| node_pipeline
node_pipeline -->|"resolves sequence"| node_uniprot
node_pipeline -->|"fetches structure"| node_alphafold
node_pipeline -->|"fetches variants"| node_clinvar
node_pipeline -->|"fetches frequencies"| node_gnomad
node_pipeline -->|"fetches overview"| node_overview
node_pipeline -->|"matches variants"| node_join
node_pipeline -->|"summarizes variants"| node_stats
node_clinvar -->|"parses records"| node_parse
node_gnomad -->|"parses records"| node_parse
node_uniprot -->|"requests data"| node_http
node_alphafold -->|"requests data"| node_http
node_clinvar -->|"requests data"| node_http
node_gnomad -->|"requests data"| node_http
node_overview -->|"requests data"| node_http
node_http -->|"fetches records"| node_api
node_http -->|"reads and writes"| node_cache
node_app -->|"renders summaries"| node_cards
node_app -->|"renders structure"| node_viewer
node_app -->|"renders plot"| node_plot
node_app -->|"renders table"| node_table
node_selection -->|"synchronizes selection"| node_viewer
node_selection -->|"synchronizes selection"| node_plot
node_selection -->|"synchronizes selection"| node_table
node_viewer -->|"uses colors"| node_palette
node_plot -->|"uses colors"| node_palette
node_table -->|"uses colors"| node_palette
node_app -->|"manages saved genes"| node_library
node_app -->|"renders library"| node_home
node_home -->|"manages folders"| node_folders
node_library -->|"uses cache"| node_cache
node_http -->|"uses desktop adapter"| node_desktopbridge
node_desktopbridge -->|"dispatches fetch"| node_fetcher
node_fetcher -->|"fetches via HTTPS"| node_api
node_fetcher -->|"uses disk cache"| node_diskcache
node_http -->|"groups cached data"| node_freshness
node_cache -->|"applies expiry"| node_freshness

click node_search "https://github.com/reeper316099/variantscope/blob/main/src/ui/search.js"
click node_app "https://github.com/reeper316099/variantscope/blob/main/src/main.js"
click node_pipeline "https://github.com/reeper316099/variantscope/blob/main/src/core/pipeline.js"
click node_uniprot "https://github.com/reeper316099/variantscope/blob/main/src/core/uniprot.js"
click node_alphafold "https://github.com/reeper316099/variantscope/blob/main/src/core/alphafold.js"
click node_clinvar "https://github.com/reeper316099/variantscope/blob/main/src/core/clinvar.js"
click node_gnomad "https://github.com/reeper316099/variantscope/blob/main/src/core/gnomad.js"
click node_overview "https://github.com/reeper316099/variantscope/blob/main/src/core/overview.js"
click node_join "https://github.com/reeper316099/variantscope/blob/main/src/core/join.js"
click node_parse "https://github.com/reeper316099/variantscope/blob/main/src/core/parse.js"
click node_stats "https://github.com/reeper316099/variantscope/blob/main/src/core/stats.js"
click node_http "https://github.com/reeper316099/variantscope/blob/main/src/core/http.js"
click node_cache "https://github.com/reeper316099/variantscope/blob/main/src/core/cache.js"
click node_library "https://github.com/reeper316099/variantscope/blob/main/src/core/library.js"
click node_folders "https://github.com/reeper316099/variantscope/blob/main/src/core/folders.js"
click node_freshness "https://github.com/reeper316099/variantscope/blob/main/src/core/freshness.js"
click node_cards "https://github.com/reeper316099/variantscope/blob/main/src/ui/cards.js"
click node_viewer "https://github.com/reeper316099/variantscope/blob/main/src/ui/viewer3d.js"
click node_plot "https://github.com/reeper316099/variantscope/blob/main/src/ui/lollipop.js"
click node_table "https://github.com/reeper316099/variantscope/blob/main/src/ui/table.js"
click node_selection "https://github.com/reeper316099/variantscope/blob/main/src/ui/selection.js"
click node_home "https://github.com/reeper316099/variantscope/blob/main/src/ui/home.js"
click node_palette "https://github.com/reeper316099/variantscope/blob/main/src/ui/palette.js"
click node_desktopbridge "https://github.com/reeper316099/variantscope/blob/main/desktop/bridge/wails-bridge.js"
click node_fetcher "https://github.com/reeper316099/variantscope/blob/main/desktop/fetcher.go"
click node_diskcache "https://github.com/reeper316099/variantscope/blob/main/desktop/cache.go"

classDef toneNeutral fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a
classDef toneBlue fill:#dbeafe,stroke:#2563eb,stroke-width:1.5px,color:#172554
classDef toneAmber fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#78350f
classDef toneMint fill:#dcfce7,stroke:#16a34a,stroke-width:1.5px,color:#14532d
classDef toneRose fill:#ffe4e6,stroke:#e11d48,stroke-width:1.5px,color:#881337
classDef toneIndigo fill:#e0e7ff,stroke:#4f46e5,stroke-width:1.5px,color:#312e81
classDef toneTeal fill:#ccfbf1,stroke:#0f766e,stroke-width:1.5px,color:#134e4a
class node_search,node_app,node_pipeline,node_uniprot,node_alphafold,node_clinvar,node_gnomad,node_overview,node_join,node_parse,node_stats toneBlue
class node_http,node_cache,node_library,node_folders,node_freshness toneAmber
class node_cards,node_viewer,node_plot,node_table,node_selection,node_home,node_palette,node_api toneMint
class node_desktopbridge,node_fetcher,node_diskcache toneRose
class node_user toneIndigo
```

## The look (Helix Glow)

- **Tokens first.** Every colour, space, radius and duration is a CSS variable in `src/styles/tokens.css`. Dark ("Deep Sea") is the default, light is "Daylit Lab". `scripts/check-styles.mjs` fails the build if new hard-coded colours or off-scale spacing appear (the count may only go down; `scripts/style-baseline.json`).
- **Evidence colours are separate from brand colours.** ClinVar classes use `--ev-*` only, on evidence selectors only, and are never colour alone: each class has a shape and a label (`src/ui/evidence.js`, `src/ui/palette.js`).
- **Plain mode.** `html[data-effects='off']` turns off glass, blur, glow and all animation. It switches on by itself for "reduce transparency" or "more contrast". Reduced motion stops the animation.
- **Limits.** At most 3 `backdrop-filter` layers on a screen, never on tables, lists or canvases. Motion uses only opacity and transform. Fonts (Inter, IBM Plex Mono) are bundled locally.
- **Dev gallery.** `src/gallery.html` shows every component in both themes. It is not part of the production build.
- The full design history is in `docs/helix-glow-redesign/`.
