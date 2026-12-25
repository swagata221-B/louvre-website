# Developer handoff: continuing on a Windows laptop

Written 25 December 2026, for the next working session on Swagata's Windows laptop, where the network
can reach Wikimedia Commons, Poly Haven, ambientCG, Sketchfab and MyMiniFactory. Read this file first.

## 1. Project and rules

- Project: **Louvre — Beyond the Frame**, InnovArt 2027 entry. Website at `/`, second page at `/more/`,
  the game *Louvre Guardian* at `/play/`. Keep the website and the game separate.
- Repository: https://github.com/swagata221-B/louvre-website (account `swagata221-B`).
  Do **not** modify the separate original repository https://github.com/swagata221-B/museum.
- Live site (production): https://swagata221-b.github.io/louvre-website/. It deploys from `main` through
  `.github/workflows/deploy.yml`. `main` is the stable fallback release: **never push unfinished work to it.**
- Commits: author `Swagata Mallick <swagata.mallick.2020@gmail.com>`, no co-authors, no assistant credits.
  Preserve history, never force-push, `git fetch` before every push, focused commits, merge to `main`
  only by fast-forward after the full suite passes **and** Swagata approves.
  ```powershell
  git -c user.name="Swagata Mallick" -c user.email="swagata.mallick.2020@gmail.com" commit -m "…"
  git fetch origin; git push origin <branch>
  ```
- Never disable or skip a failing test to make the project look complete. Never fabricate measurements,
  participant results, device tests or organiser approval. Never replace authentic paintings with generated
  imitations. Label reconstructions and simplified or non-contiguous transitions; do not invent real museum
  connections. Use free tools and legally reusable assets only; refuse NC and ND licences.
- No mentions of AI in any text a visitor sees, in the website or the game.
- Do not submit the competition entry or register for the presentation (Devpost and Google Form close on
  2 January 2027 at 12:00 EST, 23:00 Bangladesh time; presentation 3 January). That is Swagata's to do.
- Feature freeze planned for 30–31 December.

## 2. Branches

| Branch | State | What it holds |
|---|---|---|
| `main` (= production) | `0e66dfb` | Last deployed release |
| `polish/innovart-audit` | `c670173` | Swagata's wing plan, palace history, credits, social card |
| `feature/museum-map` | pushed, on top of `polish/innovart-audit` | Everything below in "Completed" (not deployed) |
| `fix/venus-room-346` | branched from `feature/museum-map` at `ee6ef26` | Game data: Venus de Milo Room 345 → 346, with tests (not deployed). Bring it in with `git merge fix/venus-room-346` (no rebase: it is already pushed) |

## 3. Setup on Windows

1. Install **Git**, **Node.js 22 LTS** (https://nodejs.org) and, for the 3D work, **Blender 4.2 LTS or newer**
   (https://www.blender.org/download/, free). Optional: **KTX-Software** (`toktx`) for KTX2 textures.
2. ```powershell
   git clone https://github.com/swagata221-B/louvre-website.git; cd louvre-website
   git checkout feature/museum-map
   npm ci
   npx playwright install chromium
   ```
3. Python only for the lightmap export helpers: `py -m pip install numpy opencv-python pillow`.

## 4. Everyday commands (PowerShell)

| Task | Command |
|---|---|
| Dev server | `npm run dev` → http://localhost:5173/ |
| Type check + unit tests | `npx tsc -b; npm test` (Vitest, 141 tests on `fix/venus-room-346`) |
| Build | `npm run build` (output `dist/`) |
| GitHub Pages build (as deployed) | `$env:BASE_PATH="/louvre-website/"; npx vite build --configLoader runner; Remove-Item Env:BASE_PATH` |
| Full browser suite (~15–20 min) | `npm run build; npx playwright test --workers=1 --reporter=line` |
| One spec | `npx playwright test tests/e2e/restore.spec.ts --workers=1` |
| Preview a build | `npx vite preview --configLoader runner --port 5400 --strictPort` |
| Uncut recording of the restoration | with the preview running: `node scripts/qa/record-restore.mjs d` (desktop) or `m` (phone) → `output/recordings/` |

On a real GPU the 3D scenes run far faster than in the cloud machine's software renderer; re-measure
performance there and label numbers with the device and browser used.

## 5. Completed on `feature/museum-map`

| Commit | Work |
|---|---|
| `48df864` | Museum map (`#louvre`, `#louvre-denon`, `#louvre-room-711`), arrival under the pyramid, Denon journey into Room 711 |
| `b33593b` | Venus de Milo in Room 346 on the website (the Louvre's masterpiece pages) |
| `3a235b2` | Grande Galerie in 3D: Blender-built, Cycles-baked lightmaps, scroll-driven walk through three bays (rooms 710, 712, 716), reveals, inspection, doorway into Room 711; 23 works checked on collections.louvre.fr |
| `de5b902` | Gallery loading poster (a still of its own render), early preload from the map and the Denon choice |
| `4b7ef94`, `ee6ef26` | **Restore a masterpiece** (Room 700): soft brush → solvent swab → UV lamp on *Liberty Leading the People*; simulated dust, varnish, cracks and 1949 retouches drawn by a WebGL shader over the photograph; automatic finish, before/after slider, "Clean it for me" for keyboard users, no-WebGL fallback; labelled as an educational simulation; facts from the Louvre's 30 April 2024 article |
| `c8ad208` | HD asset manifest, Windows-ready download/import scripts, recorder, this handoff |
| (next) | **After closing → Become the Guardian**: press and hold *Close the museum*; eight banks of lights go out towards the visitor; night layer, exit lights, camera LED, a torch that reveals the gallery; *Start your shift* plays a radio line and fades into `/play/` |

Last verified: unit tests all pass; `restore`, `grande-galerie`, `museum-map` specs pass; full suite of 35 passed
on `48df864`. See `docs/` and the latest suite log before merging.

## 6. Pending, in priority order

1. **Run the full suite** on the branch to be released; fix anything red. Then ask Swagata before merging.
2. **Venus de Milo, game side**: `fix/venus-room-346` changes the room in game data, story, patrols and the
   regression test. Run `npx playwright test tests/e2e/regressions.spec.ts` and the full suite, then merge it
   into `feature/museum-map`.
3. **HD assets** (this laptop can reach the sources): `powershell -ExecutionPolicy Bypass -File scripts\fetch-hd-assets.ps1`
   (dry run, shows licences), then add `-Go`. Check every "to check" item in `assets/hd-assets.json` on its page
   first. After importing, rebuild and compare screenshots before and after.
4. **Cinematic chapters** from the creative brief, one polished at a time (quality before quantity):
   - Create a Masterpiece (canvas, brushes and colours; an educational painting sequence).
   - From Stone to Sculpture (stages of carving).
   - Discover Hidden Layers: cinematic transitions for the existing conservation layers (Cana).
5. **Galleries, in order**: Crypt of the Sphinx (Sully 338), Cour Marly (Richelieu 102), Daru Staircase with the
   Winged Victory (703), Galerie d'Apollon (705, only with good photographs). Sculptures: a licensed scan, or a
   Blender reconstruction labelled as one; if it is not convincing, a labelled photograph instead.
6. Writing audit of every visible text (concise museum English, no AI mentions), and the before/after
   screenshots, performance numbers, gallery report and eight-chapter checklist that are owed before deployment.

## 7. Assets: slots, paths and how to replace them

Every temporary asset sits in a fixed slot; replacing the file changes the site without code changes.
`node scripts/import-assets.mjs <slot> <file> --source <url> --license <id> --author <name>` converts, writes and
records credits in `assets/ASSET_CREDITS.json`. Lists per gallery: `assets/<gallery>/REQUIRED_HD_ASSETS.md`.

| Slot | File(s) | Read by |
|---|---|---|
| `galerie:<parquet|plaster|marble|gilt>-<albedo|normal|rough>` | `public/images/galerie/tex/*.webp` | `src/website/galerieScene.ts` |
| Grande Galerie model and light | `public/models/galerie.glb`, `public/images/galerie/lm-*.webp`, `galerie.json` | `galerieScene.ts` (rebuild with Blender, below) |
| Gallery poster | `public/images/galerie/poster.webp`, `poster-portrait.webp` | `GrandeGalerie.tsx` (re-capture after changing the scene) |
| `restore:liberty` | `public/images/restore/liberty.webp` (≤ 3200 px) | `src/website/Restore.tsx` |
| `photo:<gallery>/<name>` | `public/images/hd/<name>.webp` + `-1600.webp` | reference / side-by-side photographs |
| `model:<name>` | `public/models/<name>.glb` (meshopt) | future sculpture scenes |
| Room 711 lightmaps | `public/images/room711/lm-*.webp` | `src/website/room3dScene.ts` |
| HDRI | `public/hdri/lobby.exr` (Poly Haven, CC0, via `@pmndrs/assets`) | both 3D scenes |
| Paintings | `public/artwork/*.jpg`, `public/artwork/collection/<ark>.jpg` | website and game (keep names) |

## 8. Blender and asset scripts

Run Blender scripts headless (adjust the version folder):
```powershell
$B = "C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"
$env:SAMPLES = "24"; & $B -b -P scripts\blender\grande_galerie.py -- build\gg     # geometry + bake + GLB
py scripts\blender\export_lightmaps.py build\gg public\images\galerie                # lightmaps → WebP + galerie.json refs
node scripts\optimize-glb.mjs build\gg\galerie.glb public\models\galerie.glb         # meshopt
py scripts\blender\make_textures.py public\images\galerie\tex                        # procedural PBR set
& $B -b -P scripts\blender\room711_bake.py -- build\bake711; py scripts\blender\room711_export.py build\bake711 public\images\room711
```
`SKIP_BAKE=1` exports geometry only. `NEUTRAL=1` (default) bakes in neutral grey, so the light carries no tint.
Lessons learned: keep material names (glTF Transform `dedup` must not merge materials), keep UV sets
(`prune({ keepAttributes: true })`), and in three.js lightmaps use `channel = 1`, `flipY = false`.

## 9. Code map

- `src/website/Website.tsx`: chapter order. `Film.tsx`: the scroll film and the hall choice.
  `MuseumMap.tsx` + `museum.ts`: map and stop registry. `journey.ts`: guided scrolling.
- 3D on the website is only in `room3dScene.ts` and `galerieScene.ts`, both loaded with dynamic `import()`;
  `src/website/isolation.test.ts` enforces this. The restoration uses raw WebGL (`restoreGL.ts`), no three.js.
- The game lives in `src/louvre/`, `src/world/`, `src/heritage/`, `src/ui/`; the website must not import from them.

## 10. Known limitations (be honest about them)

- The Grande Galerie is a coherent, daylit reconstruction, not photoreal: three of nine bays, procedural
  textures, baked light at a modest sample count. HD textures and real reference photos will help most.
- The restoration's surface is simulated; the photograph underneath predates the 2024 cleaning.
- Performance figures taken in the cloud machine used software rendering; measure again on real devices.
- No physical-device or participant results exist yet; do not claim any.
