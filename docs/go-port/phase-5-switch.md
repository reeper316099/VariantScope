# Go port, phase 5: switching the releases to Go

From version 0.7.0 the released desktop app is the Go program, and Electron is gone from the repository.

## What was done, in order

1. **Released Electron 0.6.0 first.** When its window closes, it copies your saved-genes list, folders, theme and recent searches into `preferences.json`. The Go app reads that file, so anyone who opens and closes 0.6.0 once keeps their list when they update. (Gene data was never at risk: both apps use the same files.)
2. **Made installers for the Go app** (`scripts/package-desktop-go.mjs`):
   - **macOS:** one universal `.dmg` (Apple Silicon and Intel), made with Apple's own `hdiutil`. The app is ad-hoc signed and its signature is checked.
   - **Windows:** an NSIS installer that installs for the current user (no administrator needed) and runs Microsoft's WebView2 setup if that's missing. Also a portable `.exe`. It's built on GitHub's `windows-2022` machines, because the newer image has no NSIS.
   - **Linux:** a `.deb` made with `dpkg-deb`, which Ubuntu already has, with a menu entry and icon. apt installs GTK and WebKitGTK for it. Also a `.tar.gz`. There's no AppImage: you chose this, because it would need a new tool and would have to bundle WebKitGTK.
   - **Microsoft Store:** an `.msix` made with MakeAppx from the Windows SDK. It has the same identity, logos and single `runFullTrust` capability as the Electron package.
3. **Ported the desktop end-to-end tests** (`tests/e2e/desktop.spec.js`). The Electron tests drove Electron through Playwright. The new ones drive the real Go app on Windows through WebView2's debugging port, which is Microsoft's documented way to test WebView2 apps. 33 of the 34 tests carry over. The one that moved and resized the window can't, because WebView2 gives no way to do it from outside, and a Go unit test covers the window size instead. Three things the Electron tests did by reaching into Electron's main process now go through **test hooks** in `desktop/e2e.go`: clicking menu items, replacing the Save dialog, and recording links instead of opening the browser. The hooks do nothing unless `VARIANTSCOPE_E2E=1` is set, and a unit test checks that.
4. **Switched the release workflow** (`.github/workflows/release.yml`) to build, test and package the Go app on all three systems, upload it to the release, add `SHA256SUMS.txt` and publish. The Store `.msix` stays a separate workflow artifact.
5. **Deleted Electron:** `electron/`, `electron-builder.yml`, the Electron scripts and tests, two CI jobs, and **261 npm packages**. The allowlist and CSP files that the website build also uses moved to `config/`. `isElectron()` became `isDesktop()`. The icon script now draws the SVG with headless Chrome, and the result is byte-for-byte the same icon.

## Checks

| Check                                                                                                                                              | Result                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Lint, Prettier, 326 JavaScript unit tests, web build                                                                                               | ran and passed (locally, after removing Electron)       |
| Go tests, universal macOS build, navigation and TP53 self-tests (hidden window)                                                                    | ran and passed (locally)                                |
| Windows installer: silent install, then the installed app's self-test                                                                              | ran and passed (CI)                                     |
| Linux `.deb`: installed with apt, then the installed app's self-test                                                                               | ran and passed (CI)                                     |
| Store `.msix`: built, manifest accepted by MakeAppx                                                                                                | ran and passed (CI). Not installed or submitted         |
| Desktop end-to-end tests on Windows (33)                                                                                                           | ran and passed (CI)                                     |
| Self-tests on Windows, macOS and Linux                                                                                                             | ran and passed (CI)                                     |
| The 0.7.0 release workflow itself                                                                                                                  | runs when the tag is pushed (see the release on GitHub) |
| Installing the `.dmg` by hand and seeing the Gatekeeper prompt, using the menus and Save dialog by hand, how the window looks on Windows and Linux | not run (needs a person)                                |

## Faster and smaller? The final numbers

**Download sizes.** Electron's are from the real v0.6.0 release, Go's from the CI build of the same version.

| Download                | Electron 0.6.0                              | Go                                  | Difference                           |
| ----------------------- | ------------------------------------------- | ----------------------------------- | ------------------------------------ |
| Windows installer       | 121.9 MB                                    | **7.0 MB**                          | 17× smaller                          |
| Windows portable        | 110.8 MB                                    | **12.8 MB**                         | 9× smaller                           |
| macOS                   | 121.5 MB (Apple Silicon) + 128.5 MB (Intel) | **10.2 MB**, one file for both      | 12× smaller than one of the old ones |
| Linux                   | 102.2 MB `.deb`, 126.2 MB AppImage          | **4.2 MB** `.deb`, 4.7 MB `.tar.gz` | 24× smaller (`.deb`)                 |
| Microsoft Store package | 163.2 MB (zipped workflow artifact)         | **5.3 MB** `.msix`                  | about 30× smaller                    |

**On the Mac** (Apple M2, from phase 3, same method for both):

| What                        | Electron | Go                        | Difference                  |
| --------------------------- | -------- | ------------------------- | --------------------------- |
| App on disk                 | 259.9 MB | 10.5 MB (21 MB universal) | 96% smaller (92% universal) |
| Memory after startup        | 409 MB   | 192 MB                    | 53% less                    |
| Startup to home page        | 345 ms   | 416 ms                    | **Go about 70 ms slower**   |
| Opening a saved gene (TP53) | 134 ms   | 137 ms                    | the same                    |

### What this means

- **Much smaller and lighter, not faster.** Electron brings its own copy of Chromium. The Go app uses the web view already on your computer, which is where the size and memory savings come from. Everything you see is the same JavaScript, so opening and drawing a gene takes the same time. Startup is a little slower, but not by enough to notice.
- **The trade-off is reliance on the system.** The Go app depends on the system's web view: WebView2 on Windows 10, and WebKitGTK on Linux. Electron brought everything with it. The installers handle that on Windows and Debian/Ubuntu.
- **Testing shifted.** Electron could be tested the same way on all three systems. Now the full desktop end-to-end suite runs only on Windows (WebView2), while macOS and Linux get the self-tests (navigation blocked, a gene loads, the list is saved) on every push.

## What's left for you

- **Microsoft Store:** download the `store-package-windows` artifact from the 0.7.0 Release run and upload the `.msix` to Partner Center (`docs/MICROSOFT_STORE.md`). If the Store never had Electron 0.6.0, Store users start with an empty saved-genes list. Their gene data stays.
- **Try it by hand once:** install the `.dmg`, open it past the Gatekeeper warning, search TP53, export a CSV and a PNG, and use the menus.
