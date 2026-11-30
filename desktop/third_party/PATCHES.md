# Patched dependencies

Two dependencies are kept here as patched copies, each used through a `replace` line in `desktop/go.mod`:

- `wails/` is a copy of [Wails](https://github.com/wailsapp/wails) **v2.17.1** (MIT licence, see `wails/LICENSE`), . To save space, the folders only the `wails` command-line tool needs were left out: `cmd/`, `pkg/templates/`, `pkg/commands/`, `pkg/buildassets/`, `test/` and the `_test.go` files.
- `go-webview2/` is a copy of [go-webview2](https://github.com/wailsapp/go-webview2) **v1.0.22** (MIT licence, see `go-webview2/LICENSE`), the Windows web view library Wails uses. The `_test.go` files were left out.

Every change is marked with a `VariantScope patch` comment. Search for that text when you upgrade Wails, and apply the same changes to the new version.

## Why

VariantScope's security rules say the window may never show another website, and its tests must run without taking focus. Wails v2.17.1 can do neither:

- On macOS it always brings the app to the front when it starts (`activateIgnoringOtherApps:YES`), with no option to turn this off.
- It has no hook to stop the window from navigating to another site, or to stop new windows.
- Its built-in `BrowserOpenURL` lets the page open any address in the system browser, with no allowlist.

## The changes

| File | Change |
|---|---|
| `internal/frontend/desktop/darwin/AppDelegate.m` | With `VARIANTSCOPE_BACKGROUND=1` (tests only): no Dock icon (accessory app), no `activateIgnoringOtherApps`, and the window is never shown. It also opts out of App Nap, which otherwise stalls the invisible test window. |
| `internal/frontend/desktop/darwin/WailsContext.m` | Remembers the app's own address. Cancels any navigation to a different scheme, host or port. Refuses new windows (`createWebViewWithConfiguration` returns nil). Denies camera and microphone requests. In background mode (tests) only, turns off WebKit's slowing-down of hidden pages, using two unofficial WebKit preferences (`hiddenPageDOMTimerThrottlingEnabled`, `pageVisibilityBasedProcessSuppressionEnabled`), so tests in the never-shown window don't stall. Each is set only if this WebKit has it. |
| `internal/frontend/dispatcher/browser.go` | Ignores `BrowserOpenURL` messages from the page. The app's own `OpenExternal` (with its allowlist) is the only way to open a link. |

| `internal/frontend/desktop/linux/window.c` | Remembers the app's own origin. Refuses navigation to any other origin and all new windows (`decide-policy`). Denies every permission request (`permission-request`). |
| `internal/frontend/desktop/windows/frontend.go` | Cancels navigation to any other origin (`NavigationStarting`) and refuses new windows (`NewWindowRequested`). Wails' own code **allowed every permission request** (`SetGlobalPermission(Allow)`); this patch denies them all instead. A cancelled navigation also "completes" in WebView2, and Wails then told the app the page was ready again; now that only happens for navigations that succeeded. |

### go-webview2

go-webview2 v1.0.22 has no `NavigationStarting` or `NewWindowRequested` events (v1.0.23 doesn't either), so they were added in the same style as its existing `NavigationCompleted` event:

| File | Change |
|---|---|
| `pkg/edge/ICoreWebView2NavigationStartingEventArgs.go`, `...EventHandler.go` | New. The method order of the COM table was copied from the generated bindings in Wails v3.1.0, which come from Microsoft's interface definitions. |
| `pkg/edge/ICoreWebView2NewWindowRequestedEventArgs.go`, `...EventHandler.go` | New, built the same way. |
| `pkg/edge/corewebview2.go` | `AddNavigationStarting` and `AddNewWindowRequested`. The table entries already existed. |
| `pkg/edge/chromium.go` | Creates and registers the two handlers, and adds `NavigationStartingCallback` and `NewWindowRequestedCallback`. |
| `pkg/edge/ICoreWebView2NavigationCompletedEventArgs.go` | `GetIsSuccess` (the table entry already existed). |

The Windows and Linux changes can only be compiled and run on those systems, so GitHub Actions is their only check (the `desktop-go` job in `.github/workflows/ci.yml`).
