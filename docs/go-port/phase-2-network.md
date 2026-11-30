# Go port, phase 2: the Go app downloads and saves data

The Go desktop app can now look up a gene for real. It downloads from UniProt, AlphaFold, NCBI (ClinVar and Gene) and gnomAD, then saves the answers on disk. A gene opens instantly the next time, even offline. Electron is still the released app.

## What was built

- **`desktop/allowlist.go`** lists which addresses may be fetched and which links may open in your browser. The lists and rules are the same as `electron/allowlist.js`: https only, no user name or password in the address, no unusual ports, only the four data hosts.
- **`desktop/fetcher.go`** does the network requests. It works like the Electron version:
  - 20 s timeout, one retry for network errors, 429 and 5xx answers, and a 25 MB size limit.
  - Redirects are refused, so an answer can never send the app to another host.
  - Requests to the same host are spaced out (at least 340 ms apart for NCBI, which allows 3 a second).
  - It returns the same answer shape the screen already expects, including "offline" and "blocked".
- **Saved data stays compatible with Electron.** The saved-file name comes from the request address written exactly the way a browser writes it, and a test checks the Go version against Node.js for real app addresses. So genes saved by the Electron app open in the Go app, and the other way round.
- **`desktop/selftest/gene.js`** times opening a gene inside the app. The same file is used for both apps, so they're measured exactly the same way. **`scripts/bench-gene.mjs`** runs it.

## Problems found and fixed

1. **UniProt compresses its answer twice** when a request accepts exactly `gzip`, which is what Go asks for by default. The app then received scrambled data. Browsers, and so Electron, ask for `gzip, deflate`, and UniProt answers normally to that. I checked with `curl` that only UniProt does this. NCBI and AlphaFold behave the same for either request. **Fix:** the Go app now asks for `gzip, deflate` like a browser and unpacks the answer itself. A test covers gzip, deflate and an unknown format.
2. **Background test runs hung at random.** Two causes, both in the testing, not the app:
   - **WebKit slows down pages in hidden windows**, which test windows are. **Fix:** the patched Wails turns that off with two unofficial WebKit settings, in test runs only (details in `desktop/third_party/PATCHES.md`). Apple doesn't document these settings, so a future macOS could remove them. The patch only uses them if they exist.
   - **The test started searching before the app had finished starting**, because Wails reports "page ready" a moment early. **Fix:** the test waits until the app has filled in its version label. After both fixes, 6 of 6 runs in a row passed, and so did the final check runs.
3. **A test change briefly took focus on your screen.** For a fairer memory comparison, I had made the test window "shown but transparent". That interrupted you, so I put it back to never shown. You watched a launch afterwards and it was clean. Phase 1's memory figure for Go was measured with the transparent window. Before that change, the hidden window measured 190 MB against 193 MB, so it makes no real difference.

## Checks

| Check                                                                                                                                                                                                                                         | Result                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Go unit tests (21): allowlist, browser-identical addresses, saved data, blocked addresses, saving and reusing, headers and POST, text and invalid JSON, 404 and retry, refused redirects, size limit, NCBI spacing, offline, gzip and deflate | ran and passed           |
| Real app, hidden: TP53 from the internet, every panel must finish "ready"                                                                                                                                                                     | ran and passed (16.0 s)  |
| Real app, hidden: navigation self-test from phase 1                                                                                                                                                                                           | ran and passed           |
| JavaScript unit tests (333), ESLint, Prettier                                                                                                                                                                                                 | ran and passed           |
| Saving files and opening links                                                                                                                                                                                                                | not ported yet (phase 3) |
| Windows and Linux                                                                                                                                                                                                                             | not run (phase 4)        |

## Faster and smaller? Phase 2 numbers

Apple M2, 16 GB, macOS 27.0.1. `node scripts/bench-gene.mjs <go|electron> <app> 5 TP53` runs 1 launch that downloads TP53 into an empty data folder, then 5 launches that open it from saved data. Both apps ran in background mode, one after the other, in the same session.

| What                                   | Electron | Go        | Difference                                                                 |
| -------------------------------------- | -------- | --------- | -------------------------------------------------------------------------- |
| Open TP53 from saved data, median of 5 | 134 ms   | 137 ms    | **the same**                                                               |
| Open TP53 from the internet (1 run)    | 17.1 s   | 16.4 s    | the same (decided by the servers and the internet)                         |
| macOS app size                         | 258.8 MB | **10 MB** | **96% smaller** (was 9.1 MB in phase 1; the network code added about 1 MB) |

### What this means

- **Opening a gene is not faster in Go, and it isn't slower.** Nearly all of the time goes on the screen code: drawing the 3D structure, the plot and the table, which is the same JavaScript in both apps. The Go side only reads a few files from disk, which takes a tiny part of the 137 ms.
- **The download time is set by UniProt, NCBI, AlphaFold and gnomAD**, and NCBI's limit of 3 requests a second. Neither app can change that.
- **The real win is still size and memory.** The app is about 25 times smaller, and phase 1 measured about half the memory. This phase didn't change the app's memory use, so I didn't measure it again.
