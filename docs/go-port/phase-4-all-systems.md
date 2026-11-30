# Go port, phase 4: Windows and Linux

The Go desktop app now builds and passes its real-app tests on **Windows, Linux and macOS**, on GitHub Actions. The Windows and Linux versions block navigation and new windows just like the macOS one. Electron is still the released app until phase 5.

## What was built

- **Linux** (`desktop/third_party/wails/.../linux/window.c`): the window may only show the app's own page (`wails://wails`). Navigation anywhere else and new windows are refused, and permission requests are denied.
- **Windows** needed more work. Wails uses go-webview2 to talk to Microsoft's WebView2, and that library had no events for "a navigation is starting" or "a new window is requested".
  - **Added the two events to a patched copy of go-webview2** (`desktop/third_party/go-webview2/`). The order of a COM interface's methods has to be exactly right, so I copied it from the code Wails v3.1.0 generates from Microsoft's interface definitions, not from memory. Their generated `GetUri` has a small bug (it passes the pointer instead of its address), so I used go-webview2's own correct version of that function.
  - **Wails denies permissions now.** Its Windows code **allowed every permission request** (camera, microphone, location, notifications). The patch denies them all, as the Electron app did.
  - **Cancelled navigations no longer re-run the startup hook.** In WebView2 a cancelled navigation still "completes", and Wails then told the app the page was ready again. CI caught this: the self-test kept restarting. Wails now only does that for navigations that succeeded.
- **CI** (`.github/workflows/ci.yml`, job `desktop-go`) builds and tests the Go app on all three systems on every push:
  - Go tests
  - a full build
  - the real-app navigation self-test (**required**)
  - the real-app TP53 self-test (allowed to fail, because it depends on four outside servers)
  - The built apps are uploaded as downloadable files.
- **`scripts/selftest-desktop-go.mjs`** runs a self-test on any system, using a virtual screen on Linux.
- **Build script fix:** on Windows the build went through a shell, which broke the `-ldflags` value apart. It now calls `wails.exe` directly.

All patches are listed in `desktop/third_party/PATCHES.md`.

## Checks (GitHub Actions run 46341997076)

| System                                | Go tests       | Build          | Navigation self-test                                                                                                      | TP53 self-test (live data)                                         |
| ------------------------------------- | -------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Windows (windows-latest)              | ran and passed | ran and passed | **ran and passed**: `window.open` blocked, link and `location` change to example.org both blocked, page stayed on the app | ran and passed: 14.3 s, all 7 panels ready, gene saved to the list |
| Linux (ubuntu-latest, virtual screen) | ran and passed | ran and passed | **ran and passed**                                                                                                        | ran and passed: 16.2 s                                             |
| macOS (macos-latest)                  | ran and passed | ran and passed | **ran and passed**                                                                                                        | ran and passed: 24.7 s                                             |

The rest of that CI run also passed: lint, unit tests, the 4 browser end-to-end shards, the Electron end-to-end tests, and Electron packaging on all three systems.

**Not checked:**

- **Whether a person sees the window correctly** on Windows or Linux. The CI tests run with the window hidden.
- **The Save dialog and the menus** on Windows and Linux.
- **Real computers.** CI machines are fresh virtual machines. Some Windows 10 PCs don't have Microsoft's WebView2 runtime (Windows 11 always does), and the Go app can't start without it. Phase 5's installer has to handle that.
- **Linux** needs the `libwebkit2gtk-4.1` library installed. Phase 5's packaging has to handle that too.

## Faster and smaller? Phase 4 numbers

There are no installers for the Go app yet (that's phase 5), so this compares **the Go app itself, uncompressed**, against **Electron's compressed installers** from the v0.4.0 release. That comparison favours Electron, and Go is still about ten times smaller.

| System                | Electron installer (compressed)        | Go app (uncompressed) | Difference                                              |
| --------------------- | -------------------------------------- | --------------------- | ------------------------------------------------------- |
| Windows               | 121.9 MB (Setup), 110.8 MB (portable)  | **13 MB** `.exe`      | about 9× smaller                                        |
| Linux                 | 126.2 MB (AppImage), 101.9 MB (`.deb`) | **11 MB** program     | about 9–11× smaller                                     |
| macOS (Apple Silicon) | 121.5 MB (`.dmg`); 259.9 MB unpacked   | **10 MB** `.app`      | about 12× smaller than the `.dmg`, 25× smaller unpacked |

Opening TP53 from the internet took 14–25 s on the CI machines. That depends on the servers and the network, not on Go, so it isn't a speed comparison. I didn't measure startup or memory on Windows or Linux: CI machines are shared virtual machines, and timings there aren't reliable enough to report.
