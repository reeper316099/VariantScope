# Go port, phase 3: everything the Electron app did, now in Go

The Go desktop app now does everything the Electron app does, on macOS. Electron is still the released app until phase 5.

## What was built

| Feature                                                       | How the Go app does it                                                                                                                                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Open a link**                                               | `OpenExternal` opens it in your browser, but only for the allowlisted https sites (same list as Electron). The page can't use Wails' own "open any link" function (patched out in phase 1).                                 |
| **Export CSV / PNG**                                          | `SaveFile` shows the macOS Save dialog and writes the file. Names are cleaned (`../TP53 variants` becomes `TP53_variants.csv`), only `csv` and `png` are allowed, and files are limited to 50 MB.                           |
| **Menus**                                                     | The same File, Edit, View and Help menus as Electron, with the same shortcuts (⌘E, ⌘K, ⌘D). Menu actions reach the page as the same fixed `vs:menu` names. Zoom in and out aren't there, because Wails has no zoom setting. |
| **Window size**                                               | Remembered in `window-state.json`, the same file Electron uses. Electron also remembered the window's position; the Go app restores the size only.                                                                          |
| **Your saved-genes list, folders, recent searches and theme** | Kept in `preferences.json` in the data folder (details below).                                                                                                                                                              |

### Your list and folders move from Electron to Go

The page keeps these small items in the browser engine's storage. Electron (Chromium) and the Go app (macOS WebKit) each have their own, so phase 1 found that the Go app started with an empty list. The fix:

- **Shared code (one function changed):** `storage()` in `src/core/cache.js` uses `window.api.preferences` when the desktop app provides one, and `localStorage` otherwise. The website and Electron behave exactly as before.
- **Go app:** the items live in `preferences.json`. Before the app's code runs, the page loads `/vs-preferences.js`, which Go builds from that file. Every change goes back to Go and is written to the file at once. Only the page's own items are accepted (`vs:library`, `vs:folders`, ...), up to 1 MB each and 5 MB in total.
- **Electron app:** when its window closes, it copies the same items into `preferences.json` (`electron/preferences-export.js`). It waits at most 2 seconds, so closing never hangs. **This only helps if you open and close the Electron version once after updating to it**, which is why phase 5 has to release this Electron change before the switch.

## Checks

| Check                                                                                                                                                                                                                                     | Result                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Go unit tests (30): save names, PNG decoding, size limits, refused links, menu items and their links, window size (including Electron's file), preferences (saving, reloading, refused names, oversized items, broken files, safe script) | ran and passed                                                                                                |
| JavaScript unit tests (337, including the new desktop-storage and Electron-export tests), ESLint, Prettier                                                                                                                                | ran and passed (all checked by exit code)                                                                     |
| Browser and Electron end-to-end tests (107: 73 browser, 34 Electron)                                                                                                                                                                      | ran and passed                                                                                                |
| Real Go app, hidden: TP53 twice, and the saved list must reach `preferences.json`                                                                                                                                                         | ran and passed (16.4 s from the internet, then 230 ms from saved data)                                        |
| Real Go app, hidden: navigation self-test                                                                                                                                                                                                 | ran and passed                                                                                                |
| **Moving your data:** Electron saves a list, a folder ("Cancer genes") and a theme, then closes; the Go app then starts on the same data folder                                                                                           | ran and passed: Electron wrote all three items, and the Go page received all three                            |
| The Save dialog, opening links in your browser, and clicking the menus                                                                                                                                                                    | not run. These need a real person, a visible window and system dialogs. The rules behind them are unit-tested |
| Windows and Linux                                                                                                                                                                                                                         | not run (phase 4)                                                                                             |

**Problem found:** building the Electron app on this Mac failed at its last step (ad-hoc signing), because of iCloud Drive file metadata. That's the same problem the README already describes. The app itself was built with the new code and was used for the tests above. GitHub's build machines don't have iCloud.

## Faster and smaller? Phase 3 numbers

Apple M2, 16 GB, macOS 27.0.1, `scripts/bench-desktop.mjs`. Electron and Go alternated, 2 rounds of 5 launches each. The benchmark now waits until each app has fully exited before the next launch. Without that, Electron's new 2-second preferences copy on close made one launch fail.

| What                                | Electron | Go          | Difference                          |
| ----------------------------------- | -------- | ----------- | ----------------------------------- |
| macOS app (Apple Silicon, unpacked) | 259.9 MB | **10.5 MB** | **96% smaller (about 25× smaller)** |
| Startup to home page, median of 10  | 345 ms   | 416 ms      | **Go is about 70 ms (20%) slower**  |
| Memory 3 s after startup, median    | 409 MB   | **192 MB**  | **53% less**                        |

### What this means

- **Size and memory stay the big win.** The features added in this phase cost the Go app about 0.5 MB.
- **Startup got slower than in phase 1**, where Go and Electron were roughly tied. Go now loads the saved items before the app starts (one extra small file), and the test window is now never shown, which phase 1 measured only partly. I can't tell how much each contributes. Electron's test window is transparent but drawn, so the two aren't set up identically. A real, visible launch might start differently, but I won't test that, because it would take over your screen. About 70 ms isn't something a person notices, but it's a measured slowdown and I won't call it "faster".
- **Memory may be flattered slightly**, for the same reason: a page that's never shown doesn't need to be drawn on screen.
