# Asset licences — visual upgrade

Every asset added in this upgrade was checked before use. Nothing paid, nothing with a subscription, no AI-generated characters, and no source packs are committed: only the processed files in `public/models/characters/` ship.

| Asset | Author | Licence | Where the licence was verified | Shipped as |
|---|---|---|---|---|
| Ultimate Modular Men Pack (Suit, Casual, Casual 2, Beach, Punk, Adventurer outfits) | Quaternius | CC0 1.0 Universal | `LICENSES.md` of the public mirror `github.com/trebeljahr/quaternius-showcase` (lists the pack as CC0-1.0 with the quaternius.com page) | `m-*.glb`, 66–96 KB each |
| Ultimate Modular Women Pack (Suit, Casual, Formal, Adventurer, Punk outfits) | Quaternius | CC0 1.0 Universal | same mirror `LICENSES.md` | `f-*.glb`, 68–81 KB each |
| Universal Animation Library | Quaternius | CC0 1.0 Universal | Quaternius's own `License.txt` shipped beside `UAL1.glb` in `github.com/tilakpatell/tilakverse-assets` | clips inside `anims-m.glb`, `anims-f.glb` |
| Universal Animation Library 2 | Quaternius | CC0 1.0 Universal | Quaternius's own `License.txt` beside `UAL2.glb` in the same repository | clips inside `anims-m.glb`, `anims-f.glb` |
| Guard belt, buckle, radio, antenna, badge, ID card, shoulder mic | Project code | Project licence | written in `src/louvre/characters.ts` | procedural geometry |
| Oak parquet, plaster, roughness and relief maps | Project code | Project licence | `src/louvre/textures.ts` (`TEX.parquet`, `TEX.plaster`, `derivedMap`) | drawn on canvases at runtime |
| Music, footsteps, radio, alarm, ambience | Project code | Project licence | `src/louvre/music.ts`, `src/louvre/sound.ts` | generated live with Web Audio; no audio files |

CC0 asks for no attribution. The game still credits Quaternius in *Credits & about*, and both packs are entered in `asset-manifest.json` with SHA-256 hashes of every shipped file.

**Unchanged:** the paintings (public-domain reproductions from Wikimedia Commons), the courtyard photograph (CC BY-SA 3.0, Benh LIEU SONG) and the existing AI-asset disclosures for the cinematic concept stills.

**Processing:** `tools/characters/build-characters.mjs` (in the repository) retargets the clips, recolours materials, removes unused attributes and compresses with meshopt. Re-running it needs the four source files above; they are not in the repository.

