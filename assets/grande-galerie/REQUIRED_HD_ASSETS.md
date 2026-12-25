# Grande Galerie — required HD assets

| Priority | Asset | Use | Source | Licence | Slot / format | Substitute now |
|---|---|---|---|---|---|---|
| 1 | Oak parquet PBR set (albedo, normal, roughness, 2K–4K) | Floor | https://polyhaven.com/a/diagonal_parquet (verified page; 2.4 m wide) | CC0 (verified) | `galerie:parquet-albedo`, `-normal`, `-rough` · WebP 2048, set tile in galerieScene.ts if not 0.88 m | Procedural herringbone (acceptable) |
| 1 | Paintings at 2K–4K | The 23 works and La Belle Ferronnière | Each work's collections.louvre.fr record (links in src/website/galerie.ts) or its Wikimedia Commons file | Check the terms on each page (Commons scans of these paintings are usually public domain) | replace `public/artwork/collection/<ark>.jpg` (same name) | Current images (about 1K) |
| 2 | Interior reference photographs | Proportions, wall colour, vault and skylights, column screens | Wikimedia Commons, search "Grande Galerie Louvre" | Per file (CC BY-SA or similar: credit the author) | `photo:grande-galerie/<name>` | — |
| 2 | Historical view | Before/after comparison | Commons: File:Grande_Galerie_Louvre_by_Thomas_Allom.jpg (verified, 3,738 × 2,549) | Public domain (1840s engraving; confirm on the page) | `photo:grande-galerie/allom-1840s` | — |
| 3 | Gold leaf PBR | Frames, cornice, ribs | ambientCG, search "Metal gold" | CC0 (ambientCG's library licence; to check per asset) | `galerie:gilt-albedo`, `-normal`, `-rough` | Procedural gilding (acceptable) |
| 3 | White marble PBR | Column shafts | ambientCG or Poly Haven, search "marble" | CC0 (to check per asset) | `galerie:marble-*` | Procedural marble (acceptable) |
