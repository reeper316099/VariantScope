# Metaphor map

Each real screen/feature, its Helix Glow equivalent, plain label and quiet subtitle. "Parity" lists the [PARITY-MAP](PARITY-MAP.md) rows it covers. "Clinical" flags places that show a class, frequency or score (they get the Evidence palette + source treatment).

| Real screen/feature        | Helix Glow name        | Plain label (stays literal)                 | Quiet subtitle                                                          | Parity  | Clinical                              |
| -------------------------- | ---------------------- | ------------------------------------------- | ----------------------------------------------------------------------- | ------- | ------------------------------------- |
| Home (`#welcome`)          | Atlas                  | Explore a gene                              | "Search a human gene to see its protein, variants and population data." | P01-P05 | no                                    |
| Saved genes + folders      | Library                | Your saved genes                            | "Saved on this device. Opens instantly."                                | P06-P15 | shows % pathogenic with n of N        |
| Header search + chips      | Jump bar               | Gene symbol                                 | "e.g. BRCA1"                                                            | P01-P04 | no                                    |
| Gene header card           | Gene header (glass)    | gene symbol + protein name                  | source chips (UniProt, AlphaFold, ClinVar, gnomAD) + "data fetched"     | P16-P18 | no                                    |
| Gene overview              | Overview               | Gene overview                               | "From UniProt and gnomAD"                                               | P19     | coordinates + GRCh38                  |
| 4 stat cards               | Summary gauges         | Summary                                     | each with n of N                                                        | P20     | **yes** (share of pathogenic etc.)    |
| 3D viewer                  | Structure viewer       | 3D structure                                | "AlphaFold prediction, coloured by confidence"                          | P21-P27 | pLDDT bands; variant spheres by class |
| Gene constraint            | Constraint             | Gene constraint (gnomAD)                    | transcript id                                                           | P28     | pLI, LOEUF, missense Z                |
| What this means            | Plain summary          | What this means                             | "Descriptive counts, not a diagnosis"                                   | P29     | **yes** (counts, rarity)              |
| Selected variant           | Variant card           | Selected variant                            | ClinVar class + review status + AF with "x of y"                        | P30     | **yes**                               |
| Lollipop plot              | Variant track          | Variants along the protein                  | "Height = rarity in gnomAD"                                             | P31-P33 | **yes** (class shapes, AF height)     |
| Variant table              | Variant table          | Variant table                               | "Sortable, filterable, 50 per page"                                     | P34-P40 | **yes**                               |
| About dialog               | About and data sources | About VariantScope                          | limitations, data versions                                              | P41-P42 | provenance                            |
| Banners                    | Notices                | (info / warning / error)                    | plain, actionable                                                       | P43     | capped-load notice                    |
| Skeletons / errors / empty | States                 | per panel                                   | helix shimmer for loading                                               | P44     | no                                    |
| Theme toggle               | Theme                  | Theme                                       | remembers choice                                                        | P45     | no                                    |
| Footer                     | Disclaimer line        | "Educational use only. Not medical advice." | environment label                                                       | P46     | no                                    |
| Desktop menu               | (unchanged, native)    | File / View                                 |                                                                         | P47     | no                                    |

**Dropped (no equivalent in this app):** sequence viewer, gene-index table, separate variant page, settings page.
