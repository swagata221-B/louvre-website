# Restore a masterpiece — required HD assets

| Priority | Asset | Use | Source | Licence | Slot / format | Substitute now |
|---|---|---|---|---|---|---|
| 1 | Liberty Leading the People, 4K scan | The painting under the simulated surface | Wikimedia Commons: File:Eugène_Delacroix_-_La_liberté_guidant_le_peuple.jpg (verified; source of the current copy) | Public domain (licence read again by `fetch-hd-assets`) | `restore:liberty` · WebP up to 3200 px → `public/images/restore/liberty.webp` | Current 2048 px WebP (good up to about 1600 px wide on screen) |
| — | Photographs of the 2024 result | Not used | GrandPalaisRmn (Musée du Louvre) / Adrien Didierjean / Mathieu Rabeau | Copyrighted press images | — | The page compares the simulated surface with the photograph, and links to the Louvre's own account |

The dust, varnish, cracks and retouches are drawn by the page's shader (`src/website/restoreGL.ts`), not
taken from images, so nothing else needs replacing. The retouch strokes are placed in `RETOUCH`
(`src/website/restore.ts`), in painting coordinates.

Facts used on the page (checked 25 Dec 2026): the Louvre's article of 30 April 2024
(https://www.louvre.fr/decouvrir/vie-du-musee/la-restauration-de-la-liberte-rend-justice-au-travail-d-un-coloriste-de-genie)
says the last restoration was in 1949, the varnishes were thinned back to the original surface, and
orange retouches added to the dress in 1949 were removed. Press reports (The Guardian, 1 May 2024)
give the dates: off the wall on 20 September 2023, back on 2 May 2024.
