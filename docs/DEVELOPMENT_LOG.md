# Development log

## 2026-12-05 — Louvre — Beyond the Frame (website) and Louvre Guardian (game) separated

### Starting point (already built before this phase)
Louvre Guardian, a browser 3D game: the whole Louvre (454 rooms, 5 levels), four modes (Daily Forgery Hunt, Night Shift, Day Shift security command, Virtual Tour), guards, CCTV, incidents, minimap, map, touch controls, adaptive music. 30 unit tests and 7 Playwright tests passed at the start of the phase (verified, see `docs/TEST_REPORT.md`).

### What this phase added

**1. Louvre — Beyond the Frame (new, at `/`)**: a standalone cinematic museum website.
- `src/website/Film.tsx`, `motion.ts`: pinned, scroll-driven film. Real Louvre photograph (title) → approach (cinematic reconstruction) with a push into the pyramid's entrance → light wash through the glass → Hall Napoléon → **the doors**, cut from one canonical reconstruction (`10_doors_closed`): the frame never moves, the two leaves turn on their hinge lines in 3D perspective with visible thickness, falling shadow and a widening spill of light; the gallery beyond is lit and moves at a deeper parallax → the camera passes through the doorway → the galleries. Every visual is a function of scroll progress, so it plays in reverse. Pointer parallax at different depths per layer. Footsteps, the door and the glass shimmer follow the scroll (sound off until the visitor turns it on).
- `src/website/Exhibition.tsx`: the Mona Lisa and the Cana shown floor-to-ceiling on a projection-room stage; scrolling walks the eye from detail to detail (zoom and pan on the authentic reproduction, numbered details, editorial text); conservation lab ("The painting remembers"); horizontal timeline driven by vertical scroll; museum guide answering from verified notes with sources; quiz; invitation to play.
- No game code, geometry, textures, NPCs, HUD or rendering. Enforced by `src/website/isolation.test.ts` and the Playwright test "the website never loads the game".

**2. Shared heritage layer (new, `src/heritage/`)**: verified artwork notes with sources (`masterpieces.ts`, `learning.ts`), an educational conservation model labelled as such (`conservation.ts`), persistent simulated artwork state and discoveries (`heritageStore.ts`, browser local storage), the inspector (`HeritageUI.tsx`) and a small sound set. Used by both applications; it imports nothing from the game.

**3. Louvre Guardian (existing, moved to `/play/`)**
- The game now has its own entry (`play/index.html`) and loads only when a visitor chooses to play. Service worker scoped to `/play/`.
- New opening inside the game (`src/cinematic/CinematicIntro.tsx`, `rail.ts`, `doors.ts`): the engine's camera follows a spline from the Denon corridor, through 3D doors, past the Mona Lisa to the Cana, into a humidity alarm, and ends exactly on the gameplay camera (no cut). Skip intro available.
- First mission "The Fragile Masterpiece" (`store.ts`, `securitySim.ts`): humidity alarm beside the Cana; responses have consequences on the painting's persistent simulated condition and public access; knowing the canvas detail (learned on the website or in the inspector) makes the decision "informed" (+100). The painting in the 3D gallery shows its condition (Living Canvas). Heritage report after the mission and in the pause menu.
- Pause menu: "Explore the masterpieces" (in-game exhibition) and "Back to Louvre — Beyond the Frame".

### Decisions
- **Real-time 3D exterior rejected for the website**: a night Cour Napoléon built in the game engine was compared against the photograph and reconstructions (screenshots in `docs/qa/compare-3d-exterior.png`); the low-poly façades and blown-out pyramid were clearly weaker, so the website uses photography and reconstructions only.
- **Door animation from one canonical frame** instead of interpolating the supplied closed/open stills, which do not match geometrically.
- **No GSAP/Lenis added**: the film is a pure function of scroll progress with frame-rate-independent smoothing (`damp`), which is reversible by construction and unit-tested; adding a library would not change the result.
- **Guide without a paid model**: retrieval over verified notes; an optional endpoint (`VITE_GUIDE_ENDPOINT`) can add a model on a server that keeps its key. Not exercised (no key).

### Tests
See `docs/TEST_REPORT.md`.

### Remaining work
See `docs/STATUS_AUDIT.md` (known limitations) and `docs/REQUIRED_ASSETS.md`.
