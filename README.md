# Louvre — Beyond the Frame

**Experience the art. Discover its history. Become its protector.**

A cultural-heritage project in two independent, complementary applications:

| | What it is | Where |
|---|---|---|
| **Louvre — Beyond the Frame** | A cinematic, scroll-driven museum website: from the courtyard at blue hour, through the pyramid and Hall Napoléon, through carved doors that open as you scroll, into the galleries; then the Mona Lisa and *The Wedding Feast at Cana* floor-to-ceiling, their details, history and conservation, a museum guide that answers from verified sources, and a quiz. | `/` (`index.html`, `src/website/`) |
| **Louvre Guardian** | The playable security simulation (below). It loads only when a visitor chooses **Become the Guardian**. | `/play/` (`play/index.html`, `src/main.tsx`) |

*Discover art → Understand art → Protect art.* What a visitor learns on the website is remembered in the browser and makes their first decision in the game an informed one; their decisions change the paintings' simulated condition, which both applications show.

The website imports nothing from the game (enforced by `src/website/isolation.test.ts` and a Playwright test that checks no game asset is requested). The approach, hall, doors and galleries are **cinematic reconstructions made with AI image generation**, labelled on screen; the courtyard photograph is real (Benh LIEU SONG, CC BY-SA 3.0); the paintings are public-domain reproductions.

Project documents: `docs/STATUS_AUDIT.md` (what is done, partial or missing), `docs/DEVELOPMENT_LOG.md`, `docs/REQUIRED_ASSETS.md` (stills still needed, with generation prompts), `docs/TEST_REPORT.md`, `docs/qa/` (screenshots).

---

# Louvre Guardian (the game, at /play/)

**Protect the world's most visited museum by day — and survive it by night.**

Louvre Guardian is a browser-based 3D game set inside a walkable reconstruction of the entire Musée du Louvre: **5 levels, 3 wings, all 445 numbered galleries** from the official visitor plan, plus the Hall Napoléon and the open-air Cour Napoléon with I. M. Pei's glass pyramid. Real public-domain masterpieces hang on the walls, crowds of visitors wander the galleries, and every room has its own architecture, palette and collection.

![Louvre at blue hour](public/images/louvre-hero.jpg)

## Four ways to play

| Mode | Genre | What you do |
| --- | --- | --- |
| **Daily Forgery Hunt** | Daily puzzle · detective | Every day everyone gets the same case: a forger has swapped one of three real paintings in neighbouring galleries for a copy with a single mistake (a flipped detail, a wrong colour, a painted-out or duplicated detail). Track the suspects with the GPS, compare each with its catalogue photograph and tap the mistake. Stars for speed and accuracy, a daily streak, a spoiler-free shareable result and unlimited practice cases. |
| **Night Shift — The Seven Seals** | Story · mystical thriller with horror | After closing, the palace goes dark. Follow a missing conservator's riddles hidden in real masterpieces (“she lost both arms on an island and won the world's gaze…”), reveal seals and secret letters with an **ultraviolet lamp**, survive **marble Watchers that move only when you look away**, catch the Phantom on CCTV, and solve a **cryptex** before dawn. A twist reveals who is really behind the mask. |
| **Day Shift — Operation Chameleon** | Strategy · security command | Command 14 guards across all floors. Verify alarms on CCTV or in person, choose the right response (decoys exist), dispatch guards who path-find across stairs and escalators, keep your streak multiplier alive — and hunt the master thief *Le Caméléon*: spot his yellow-hatted accomplices among look-alikes on the camera feeds to reveal the heist target, then stake out the room before 9:00. Twists: storm power cuts and a traitor in your roster. |
| **Virtual Tour** | Exploration | Walk freely from the golden-hour courtyard into every gallery with GTA-style GPS directions, or follow the 39-stop guided route (filter by paintings, sculpture or architecture, optional audio guide) and fill your passport. |

## Highlights for judges

- **Whole-museum scale**: 454 rooms, 900+ doors, 25 staircases/escalators, generated from data with real room numbers per wing and level (`src/louvre/data.ts`, `layout.ts`). Unit tests prove every room is reachable on foot from the pyramid.
- **Real art**: 16 headline masterpieces in their actual rooms (Mona Lisa in 711, *Liberty Leading the People* in 700, *The Coronation of Napoleon* in 702…), plus 231 more real paintings, each hung once in the room where the Louvre's collection data records it, at its real size (ceiling paintings on the ceiling). Walk up to any of them for its card and a link to the official Louvre record. Rooms with no recorded paintings stay bare: nothing is invented or repeated.
- **Architecture by collection**: 41 room themes — skylit red damask for French Romantic canvases, the barrel-vaulted Grande Galerie with gilded arches, the Galerie d'Apollon's fresco vault and Crown Jewels, Egyptian sandstone, the medieval moat, Cour Visconti's golden canopy, glass-roofed sculpture courts and the Napoléon III apartments with crystal chandeliers.
- **Living crowds**: GPU-animated instanced visitors (walk cycles in the vertex shader) — hundreds of people for a handful of draw calls.
- **GPS like GTA**: set a waypoint from the map (or search any room, artwork or artist), then follow the gold route chevrons, the rotating minimap and turn-by-turn directions, including which staircase to take.
- **Play anywhere**: phones and tablets get a floating joystick, swipe-to-look, thumb buttons, haptics and a compact layout (portrait or landscape); laptops get keyboard and mouse; game controllers work too. It installs to the home screen as an app and caches galleries for offline play.
- **HD rendering**: ACES tone mapping, image-based reflections, bloom, ambient occlusion and soft sun shadows (Graphics: High), with Low/Medium for older machines.
- **Adaptive score**: music generated live with Web Audio that changes with the wing you walk into — harpsichord counterpoint among the Italian Renaissance paintings, a romantic piano waltz with the 19th-century French canvases, oud and frame drum in the Egyptian galleries, a sung chant in the medieval moat, glassy bells under the pyramid, a noir walking bass for the Forgery Hunt, a pulsing thriller for the heist and dark drones at night. The reverb follows the architecture: short in small cabinets, cathedral-long in the Grande Galerie.
- **Procedural sound**: footsteps, drones, heartbeat proximity, radio static and stingers — no audio files.
- **Built with** React 19, TypeScript, Three.js, Zustand, Vite, Vitest and Playwright.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173/ for the website and http://localhost:5173/play/ for the game. (`Play-Museum.cmd` on Windows does the same.)

Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, the app runs in a visibly labeled demo mode. Copy `.env.example` to `.env` to enable cloud sign-in (never put a service-role key in the browser).

## Controls

WASD or arrow keys move (camera-relative) · Shift sprint · **C** walk/jog · **Space** jump · controller supported · click the view for GTA-style mouse look (Esc frees the cursor) · **J / L** turn the camera · wheel to zoom · **V** first/third person · **E** inspect / use stairs · **M** museum map with search and routes · **N** next tour stop · **Tab** security control room · **F** torch · **U** UV lamp · **Space** continue dialogue · **Esc** pause.

## Quality checks

```bash
npm run check          # unit tests + production build
npx playwright install chromium
npm run test:e2e
```

## Credits

- Louvre photograph on the start screen: Benh LIEU SONG, [CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg).
- Paintings: public-domain reproductions from Wikimedia Commons (see `asset-manifest.json`). Full-resolution originals are kept in `assets-source/images`. The collection paintings come from Wikidata (Louvre ARK IDs, room, size) and Wikimedia Commons; rebuild them with `scripts/build-collection.py`, and see `public/artwork/collection/sources.json` for each file's Commons page.
- Room numbering follows the Louvre's public visitor plan; the floor plan geometry is a schematic reconstruction, not a survey.
- *The Night of the Seven Seals*, its characters and all incidents are fictional.
