# Go port, phase 0: the Electron baseline

Before porting anything, I measured the current Electron desktop app (version 0.5.0, Electron 45.2.1). These are the numbers every later phase compares against.

## How it was measured

- **Machine:** Apple M2, 16 GB memory, macOS 27.0.1.
- **Installer sizes:** the real files on the [v0.4.0 release](https://github.com/reeper316099/VariantScope/releases/tag/v0.4.0), built by GitHub Actions. The Store package is from the 0.5.0 Release dry run.
- **App size:** the unpacked `VariantScope.app` built locally with `electron-builder --mac dir --arm64`.
- **Startup and memory:** `node scripts/bench-desktop.mjs electron <app>` launches the app 6 times in background mode (invisible, never takes focus) with a throwaway data folder. The first launch is a warm-up and is not counted. It then reports the median of the other 5.
  - **Startup** is the time from launching the process until the home page first asks the desktop side for its saved genes. The app prints `[bench] ready` at that moment, but only when `VARIANTSCOPE_BENCH=1` is set.
  - **Memory** is the total resident memory of all the app's processes 3 seconds later. This counts memory shared between processes more than once, so it overstates the real use. The Go version is measured the same way, so the comparison is still fair.

## Results

| What                                                        | Electron                                   |
| ----------------------------------------------------------- | ------------------------------------------ |
| macOS app bundle (Apple Silicon, unpacked)                  | **258.8 MB**                               |
| macOS installer, Apple Silicon (`.dmg`)                     | 121.5 MB                                   |
| macOS installer, Intel (`.dmg`)                             | 128.5 MB                                   |
| Windows installer (`Setup .exe`)                            | 121.9 MB                                   |
| Windows portable `.exe`                                     | 110.8 MB                                   |
| Linux `.AppImage`                                           | 126.2 MB                                   |
| Linux `.deb`                                                | 101.9 MB                                   |
| Microsoft Store package (workflow artifact, zipped `.appx`) | 163.2 MB                                   |
| Startup to home page, median of 5                           | **450 ms** (runs: 375, 450, 538, 578, 397) |
| Memory 3 s after startup, median of 5                       | **377 MB** across 4 processes              |

## What is not measured, and why

- **Loading a gene.** The time to show TP53 is mostly waiting for UniProt, AlphaFold, NCBI and gnomAD over the internet. Their servers decide that, not Electron or Go, and it changes from minute to minute. Comparing it would be noise.
- **Windows and Linux startup or memory.** I only have this Mac. CI can build those versions but cannot time them meaningfully.

## What changed in the code

- `scripts/bench-desktop.mjs`: the benchmark (new).
- `electron/main.js`: prints `[bench] ready` once when `VARIANTSCOPE_BENCH=1` is set. Without that variable nothing changes.
