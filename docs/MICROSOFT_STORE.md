# Microsoft Store: how VariantScope gets there

From version 0.7.0 the Store version is the Go desktop app, packaged as an **MSIX** file. Microsoft signs it when you submit it, so no certificate is needed. (Up to 0.6.0 the Store package was an `.appx` made from the Electron app.)

## What is in the repo

- `desktop/build/windows/msix/AppxManifest.xml`: the package description. It holds your Partner Center identity (`ReeperStudio.VariantScope`, publisher `CN=AAB363C9-E98D-4921-9267-E845C12AB9F9`, display name "Reeper Studio"), the logos and one capability, `runFullTrust`. These are labels, not secrets. `runFullTrust` is the same capability the Electron package declared, because every desktop (Win32) program needs it.
- `build/appx/`: the four logo images (made from `build/icon.png`).
- `scripts/package-desktop-go.mjs`: on Windows it builds the package with **MakeAppx**, from the Windows SDK. MakeAppx checks the manifest against Microsoft's schema while it packs. The file is `release-go-store/VariantScope-Store-<version>-x64.msix`.
- `.github/workflows/release.yml`: the Windows job uploads it as the workflow artifact `store-package-windows`. It is **not** added to the GitHub Release, because it is unsigned until the Store signs it.
- `src/public/privacy.html`: the privacy policy, at `https://reeper316099.github.io/VariantScope/privacy.html`.

## What has been checked

- CI builds the `.msix` and MakeAppx accepts the manifest (5.3 MB).
- **Not checked:** installing the `.msix` and submitting it. Only Partner Center can do that, because the package is unsigned until the Store signs it.

## Steps for a new version

1. Push the version tag (for example `v0.7.0`) as usual. The Release workflow builds everything.
2. Open the Release run on the **Actions** tab and download the `store-package-windows` artifact. Unzip it to get `VariantScope-Store-<version>-x64.msix`.
3. In Partner Center, open VariantScope → **Start update** (or your existing submission) → **Packages**, and upload the `.msix`. Remove the old `.appx` from the submission.
4. Submit. Microsoft reviews it again, including the `runFullTrust` reason. The one you gave before still applies: it's a desktop program, with no extra system access.

## Things to know

- **Your saved list carries over only if the Electron 0.6.0 Store version ran first.** The Store gives each app its own data folder, and both versions use the same identity, so they share it. Version 0.6.0 copies the saved-genes list and folders into `preferences.json` when it closes, and the Go version reads that file. If the Store only ever had 0.5.0, people who update straight to the Go version start with an empty list. Their downloaded gene data is still there.
- **WebView2:** the Store package can't install Microsoft's WebView2 runtime. Windows 11 always has it, and most Windows 10 PCs get it through Windows Update. On a PC without it, the app can't start.
- The version in the package is the tag with `.0` added (0.7.0 becomes 0.7.0.0). The Store needs the last number to be 0.
- The identity in `AppxManifest.xml` must match Partner Center exactly. If you ever make a new Partner Center product, update it.
