# Go port, phase 1: the Go app opens the shared screen

The desktop app can now start as a Go program instead of Electron. It opens the same screen (`src/`) in the system's own web engine: WebKit on macOS, WebView2 on Windows, WebKitGTK on Linux. Electron is still the released app. Nothing changes for users until the last phase.

## What was built

- **`desktop/`** is the Go app, built with [Wails](https://wails.io) v2.17.1.
  - `main.go`: opens the window, with no right-click browser menu, one window per data folder, and a security policy header on every file.
  - `app.go`: the functions the page can call. In this phase only the home page's: list saved genes, delete saved genes, and app version.
  - `cache.go`: saved data on disk, in **the same folder and file format as the Electron app**. Genes you saved with Electron will be found by the Go version.
  - `pending.go`: fetching data, saving files and opening links are **not ported yet**. They return the error "Not available yet in the Go version". Searching a gene therefore doesn't work in this phase's build.
- **`desktop/bridge/wails-bridge.js`** gives the screen the same six `window.api` functions the Electron preload did. The shared code in `src/` didn't need a single change.
- **`desktop/third_party/wails/`** is a patched copy of Wails. `desktop/third_party/PATCHES.md` lists every change and the reason for it:
  - Background mode never takes focus and shows no Dock icon.
  - The window can't navigate to another site or open new windows.
  - Camera and microphone requests are refused.
  - The page can't use Wails' own "open any link" function.
- **`npm run build:desktop`** builds the screen for the Go app. **`node scripts/build-desktop-go.mjs`** builds and signs the whole app.

## Checks

| Check                                                                                                              | Result                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Go unit tests (saved-data format, file names, staleness, delete rules, app info, CSP header matches the page)      | ran and passed                                                                                            |
| Navigation self-test in the real app: `window.open`, a link click and a `location` change to `https://example.org` | ran and passed: the page stayed on `wails://wails/` and no window opened                                  |
| Background mode: which app was in front before and after launching the Go app                                      | ran and passed: still Claude, so focus was never taken                                                    |
| JavaScript unit tests (333), ESLint, Prettier                                                                      | ran and passed                                                                                            |
| Camera and microphone refusal, one window per data folder                                                          | not run (compiled only)                                                                                   |
| Browser and Electron end-to-end tests                                                                              | not run. This phase didn't change the web or Electron code; it only added a separate `desktop` build mode |
| Windows and Linux                                                                                                  | not run. Their navigation patches come in phase 4                                                         |

## Faster and smaller? Phase 1 numbers

Same machine as phase 0 (Apple M2, 16 GB, macOS 27.0.1), same method (`scripts/bench-desktop.mjs`). Electron and Go were measured **alternately in the same session**, 2 rounds of 5 launches each after a warm-up, so both saw the same conditions. Both windows are transparent but drawn in background mode.

| What                                | Electron | Go         | Difference                                    |
| ----------------------------------- | -------- | ---------- | --------------------------------------------- |
| macOS app (Apple Silicon, unpacked) | 258.8 MB | **9.1 MB** | **96% smaller (about 28× smaller)**           |
| Startup to home page, median of 10  | 333 ms   | 359 ms     | about the same (Go 8% slower in this session) |
| Memory 3 s after startup, median    | 406 MB   | **193 MB** | **52% less**                                  |
| Processes                           | 4        | 4          | same                                          |

### What this means

- **Much smaller and lighter.** Electron ships its own copy of Chromium in every app. The Go app uses the web engine already built into macOS, so it ships almost nothing but itself.
- **Not faster to start.** Most of the startup time goes on the web engine loading the same page with the same JavaScript, and that's the same work in both. Earlier in the same day a single round gave Go 433 ms and Electron 450 ms. The runs overlap a lot (Go 321–406 ms, Electron 316–367 ms), so I'd call it a tie. I won't claim a speed-up that the numbers don't show.
- **Memory** is the total of all four processes, and that total counts shared memory more than once. Both apps are measured the same way, so the 52% difference is fair, but neither number is "real" memory use.

## Found in this phase, to fix in phase 3

- **The saved-genes list and folders don't carry over yet.** The genes' data files are shared with Electron, but the home page's list of genes and your folder layout live in the web engine's own storage. Electron's Chromium and macOS's WebKit keep separate storage, so the Go app starts with an empty list and no folders. Phase 3 will move that list into the data folder so both versions share it.
- **Node.js is still needed to build.** It isn't needed to run the app. Vite builds the shared screen for the website and the desktop app alike. The shipped Go app contains no Node.js and no Electron.
