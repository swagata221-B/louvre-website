# Status audit — Louvre — Beyond the Frame + Louvre Guardian

Date: 2026-12-05. Every status below was checked against the code, the browser (headless Chromium, software WebGL) and the test runs on this date. Evidence files are in `docs/qa/`.

Status keys: **Done** (implemented and verified) · **Partial** · **Not done** · **Blocked** · **Planned**.

## 1. Architecture

| Item | Status | Evidence |
|---|---|---|
| Website at `/` independent of the game | Done | `index.html` → `src/website/`; `src/website/isolation.test.ts` (no game imports); Playwright "the website never loads the game" (no request to the game bundle, Three.js, `/play/` or game artwork) |
| Game at `/play/`, loads only on choice | Done | `play/index.html` → `src/main.tsx`; invitation link `href="/play/"`; service worker scoped to `/play/` |
| Shared modules limited to heritage data and UI | Done | `src/heritage/` imports nothing from the game |
| Discover → Understand → Protect link | Done | Discoveries on the website are stored in local storage (`lg-heritage-v1`) and make the game's first decision "informed" (`src/louvre/firstShift.test.ts`) |

## 2. Cinematic website

| Technique (reference: Rashad Ashur guide, SCULTURA, Immersive Mona Lisa, MoMA Magritte) | Status | Where |
|---|---|---|
| Scroll-controlled camera movement (dolly) on photographic shots | Done | `Film.tsx` — approach push into the entrance, hall walk, gallery walk |
| Reversible scroll timeline | Done | pure functions of progress; Playwright reverse test |
| First-frame/last-frame door opening from one canonical frame | Done | `10_doors_closed` cut into frame + two leaves on hinge lines, thickness, shading, light spill, camera passes through (`docs/qa/rec/02-door-opening-forward-and-reverse.mp4`) |
| Layered depth parallax (foreground/background separation) | Partial | pointer parallax at different depths per layer, deepest beyond the doorway; no per-pixel depth maps |
| Motivated transitions (light wash through glass, dark dip between rooms) | Done | `--wash`, `--dip` |
| Atmospheric movement | Done (restrained) | drifting light motes in the hall and gallery |
| Monumental editorial typography, chapter navigation | Done | Cinzel / Cormorant Garamond, Roman-numeral chapters |
| Floor-to-ceiling artwork presentation, scroll-driven detail discovery | Done | `ArtworkStory` — zoom and pan on authentic reproductions, numbered details |
| Horizontal scroll section driven by vertical scroll | Done | timeline |
| Environmental audio | Partial | footsteps, door, glass shimmer, off until enabled; no ambience bed or voice-over |
| Scroll-controlled image sequences (canvas frame playback) | Not done | needs matched frame sequences (none exist; see REQUIRED_ASSETS.md) |
| Scroll-scrubbed video | Not done | needs a generated clip (Higgsfield credits not authorised) |
| Corridor scene between hall and doors | Blocked on asset | `14_corridor_wide`, `15_corridor_mid` specified in REQUIRED_ASSETS.md; today a dark dip bridges the cut |
| Salle des États room still before the artworks | Blocked on asset | `23_salle_des_etats` specified |

**Honest comparison with your benchmark image.** The exterior (real photograph) and the approach, hall, doors and gallery reconstructions are at the photographic level of the benchmark; the door opening holds up because nothing but the leaves moves. Below the benchmark: (1) the supplied stills are 1672 px wide, so the 3–4× dollies soften on large screens; (2) there is no corridor or Salle des États photograph, so two transitions are cuts rather than continuous moves; (3) the artwork chapters use a blurred projection of the painting itself as the room, not a photographed immersive hall like the benchmark's third panel; (4) depth parallax is layer-based, not depth-mapped.

## 3. Assets

| Asset | Used? | Where |
|---|---|---|
| `louvre-hero.jpg` (real photograph, CC BY-SA 3.0, Benh LIEU SONG) | Yes | film scene I (title) |
| `02_exterior_approach` (AI reconstruction) | Yes | scene II, push into the entrance |
| `06_hall_napoleon` (AI) | Yes | scene III |
| `10_doors_closed` (AI) | Yes | scene IV — frame + two leaves (`10_doors_frame.webp`, `10_door_leaf_left/right.webp`) |
| `19_grand_gallery` (AI) | Yes | scene V; seen through the opening doors; invitation background |
| `01_exterior_hero` (AI) | No | the real photograph is used for the title instead (authentic) |
| `13_doors_open` (AI) | No | not geometrically matched with `10`; the hinge animation replaces it |
| 5 concept sheets | No (reference only) | per instructions, not used as production images |
| Mona Lisa, Wedding Feast at Cana (public domain, Wikimedia Commons) | Yes | exhibition chapters, inspector, conservation lab, timeline, guide |
| Planned assets 03–38 | 0 generated | Higgsfield needs paid credits; Blender not available; Wikimedia downloads blocked here. Prompts for the essential ones in `docs/REQUIRED_ASSETS.md` |

Every AI-generated scene carries an on-screen "Cinematic reconstruction · AI-generated image" label, and the footer explains it. No game screenshot is used anywhere on the website.

## 4. Education and guide

| Item | Status | Evidence |
|---|---|---|
| Mona Lisa and Cana inspection, zoom, hotspots (5 each) | Done | inspector + exhibition chapters |
| Artist notes, timeline (12 events), quiz (6 questions) | Done | every item cites a source (`learning.test.ts`) |
| Conservation education (educational model, labelled) | Done | website "The painting remembers"; inspector lab |
| Museum guide | Partial — *retrieval, not a language model* | `askGuide()` searches the verified notes and answers with the best passage and its source; declines uncovered questions (tested). An optional model endpoint (`VITE_GUIDE_ENDPOINT`, server-side key) is coded but **not exercised**: no API key was available. Tested examples: "Who stole the Mona Lisa?" → Peruggia passage, Louvre source; "How big is the Wedding Feast at Cana?" → size passage; "What is the price of a ticket in 2030?" → declines. |

## 5. Game (unchanged features preserved)

| Item | Status | Evidence |
|---|---|---|
| Movement, camera, both lateral key pairs, minimap heading | Done | original Playwright test "both lateral key pairs follow the rotated camera and update both maps" passes |
| Multiple rooms, stairs, map, inspection | Done | original vertical-slice tests pass |
| Security dashboard, guards, incidents | Done | QA screenshots `game-dashboard.jpg`, `game-map.jpg` |
| Game opening (3D) → gameplay hand-off without a cut | Done | `cinematic-opening.spec.ts` |
| First mission: decision → persistent consequence → heritage report | Done | `firstShift.test.ts`; recording 03 |
| Return from the game to the website | Done | pause menu "Back to Louvre — Beyond the Frame" |

## 6. Tests and measurements

- Unit tests: **68 passed, 0 failed** (13 files).
- Playwright: **12 passed, 0 failed** — 7 original game tests, 2 game-opening tests, 3 website tests.
- Website first load (preview build, local): HTML 1.2 kB; website JS 19.5 kB + shared 236 kB (React, heritage, inspector) before gzip; the hero image is preloaded. The game's 557 kB Three.js bundle is not requested.
- Frame rate: the headless test browser renders WebGL in software (≈2–3 fps for the game), so **no meaningful game FPS figure could be measured here**; the website film is CSS-composited and plays smoothly in the recordings. Real-device measurement is still to do.
- Not tested: slow-network throttling, real phones (only emulated viewports 390×844 and 844×390), Safari/Firefox.

## 7. Tools

| Tool | Status |
|---|---|
| Frontend Design skill | Used (design plan, typography, palette) |
| Playwright (with local Chromium) | Used for every screenshot, recording frame and test |
| FFmpeg | Used to encode the recordings |
| Pillow (image processing) | Used for WebP derivatives and cutting the door layers |
| Web research | Used to verify art-history facts (Louvre, Met, Britannica, Smithsonian) |
| Higgsfield CLI/Skills/MCP | Not installed — generation requires paid credits; not authorised |
| Blender / Blender MCP | Not available in the cloud workspace |
| Context7, Chrome DevTools MCP, Superpowers, Firecrawl | Not installed in the build workspace (they are desktop development integrations for your own machine) |
| GSAP / Lenis | Evaluated, not added (see DEVELOPMENT_LOG decisions) |

## 8. Known limitations (prioritised)

1. Two missing stills (corridor, Salle des États) force cuts; 1672 px masters soften during deep dollies → REQUIRED_ASSETS.md items 1–5.
2. Guide is retrieval-based; a hosted model needs a server and key.
3. No real-device performance numbers yet; no Safari/Firefox run.
4. Mobile: emulated only; portrait uses centre crops of 16:9 stills.
5. Ambient audio bed and narration not produced.
6. InnovArt rules (AI policy, existing-project policy, deadline in Bangladesh time) must be re-checked on the official pages before submission; earlier fetches did not return those details.
