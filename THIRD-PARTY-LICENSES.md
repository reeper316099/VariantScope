# Third-party licenses

VariantScope itself is MIT licensed (see [LICENSE](LICENSE)). The files below ship inside the app.

## Fonts (bundled in the app, `src/assets/fonts/`)

| Font                                           | Version used                      | License                   | License text                                                    |
| ---------------------------------------------- | --------------------------------- | ------------------------- | --------------------------------------------------------------- |
| Inter (latin subset, weights 400, 600, 700)    | `@fontsource/inter` 5.3.2         | SIL Open Font License 1.1 | [OFL-Inter.txt](src/assets/fonts/OFL-Inter.txt)                 |
| IBM Plex Mono (latin subset, weights 400, 600) | `@fontsource/ibm-plex-mono` 5.3.2 | SIL Open Font License 1.1 | [OFL-IBM-Plex-Mono.txt](src/assets/fonts/OFL-IBM-Plex-Mono.txt) |

The font files were copied from the Fontsource npm packages (they are not a dependency of this project). The fonts are not modified and not sold by themselves.

## JavaScript libraries (bundled into the app by Vite)

| Library  | Version | License      |
| -------- | ------- | ------------ |
| 3Dmol.js | 2.5.5   | BSD-3-Clause |
| Chart.js | 4.6.1   | MIT          |

## Data sources (fetched at run time, not bundled)

AlphaFold DB, UniProt, NCBI ClinVar and Gene, and gnomAD. Their terms and data versions are listed in the app's About dialog and in the README.
