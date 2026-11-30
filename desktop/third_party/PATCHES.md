# Patched dependencies

`wails/` is a copy of [Wails](https://github.com/wailsapp/wails) **v2.17.1** (MIT licence, see `wails/LICENSE`), used through a `replace` line in `desktop/go.mod`. To save space, the folders only the `wails` command-line tool needs were left out: `cmd/`, `pkg/templates/`, `pkg/commands/`, `pkg/buildassets/`, `test/` and the `_test.go` files.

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

Windows and Linux navigation blocking is added in a later phase of the Go port (see `docs/go-port/`).
