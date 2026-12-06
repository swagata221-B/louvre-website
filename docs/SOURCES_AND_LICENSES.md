# Sources and Licenses

## Official factual references

- Louvre visitor map and entrances: https://www.louvre.fr/en/visit/map-entrances-directions
- Louvre collection floor plan: https://collections.louvre.fr/en/plan
- Louvre palace and gallery references: https://www.louvre.fr/en/explore/the-palace
- Salle des États overview: https://www.louvre.fr/en/explore/the-palace/from-the-mona-lisa-to-the-wedding-feast-at-cana
- Mona Lisa collection record: https://collections.louvre.fr/en/ark:/53355/cl010062370
- Louvre collections website terms and image credits must be checked per asset before use.

## Shipped public-domain reproductions

- Mona Lisa: Wikimedia Commons `File:Leonardo da Vinci - Mona Lisa.jpg`, Public Domain Mark; local SHA-256 recorded in `asset-manifest.json`.
- The Wedding at Cana: Wikimedia Commons `File:Paolo Veronese 008.jpg`, Public Domain Mark / Yorck Project reproduction; local SHA-256 recorded in `asset-manifest.json`.

## Reconstruction notes

The vertical slice uses official public descriptions for Room 711 identity, Level 1/Denon location, midnight-blue wall treatment, parquet floor, and the Mona Lisa/Wedding Feast arrangement. Exact dimensions and non-public security positions are not asserted. Game resource placements are fictional.

## Generated visual sheets

The six supplied Louvre Guardian sheets are user-provided visual references. They are not shipped as flattened gameplay assets. Any derived model, material, icon, or interface component is independently implemented and listed in `asset-manifest.json`.


## Characters and animation (visual upgrade, December 2026)

- Character models: Quaternius, *Ultimate Modular Men* and *Ultimate Modular Women* packs, CC0 1.0 Universal (public domain dedication). GLB copies taken from the public mirror `trebeljahr/quaternius-showcase`, whose `LICENSES.md` lists both packs as CC0-1.0 with links to quaternius.com.
- Animation: Quaternius, *Universal Animation Library* 1 and 2, CC0 1.0 Universal. Copies taken from `tilakpatell/tilakverse-assets`, which ship Quaternius's own `License.txt` for each library.
- Processing: `tools/characters/build-characters.mjs` retargets 15 clips onto both rigs, recolours materials, strips unused data and compresses with meshopt. Only the processed files in `public/models/characters/` are shipped; no source packs are in the repository. Belt, radio, badge and ID card are procedural geometry written for this project.
- No paid assets, subscriptions or AI-generated character art are used. Paintings are unchanged.
