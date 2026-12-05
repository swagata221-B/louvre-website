# Test report — 2026-12-05

Environment: Linux cloud workspace, Node 22, Chromium 1243 (headless, software WebGL via SwiftShader), production build served by `vite preview`.

## Baseline (before this phase)
- Unit: 30 passed. Playwright: 7 passed (1 Grand Louvre tour, 6 Room 711 / Denon vertical-slice). Build: passed.

## Now
| Suite | Result |
|---|---|
| TypeScript (`tsc -b`) | passed |
| Unit (Vitest, 13 files) | **68 passed, 0 failed** |
| Playwright (12 tests) | **12 passed, 0 failed** |
| Production build (two entries) | passed: website 19.5 kB JS + shared 236 kB; game 457 kB + Three.js 557 kB (before gzip) |

### Playwright tests
Game (`/play/`) — the 7 original tests, unchanged except for the entry URL and the title button ("Choose another game mode" now opens the mode menu): all pass, including *both lateral key pairs follow the rotated camera and update both maps* (movement and minimap heading).
Game opening: *plays forward and back, opens a masterpiece and hands over to gameplay*; *skip intro goes straight to the first shift*.
Website (`/`): *the website never loads the game* (no request to Three.js, the game bundle, `/play/` or game artwork); *the film plays forward and in reverse, and the doors open with the scroll* (door-open value < 0.05 → between 0.3 and 0.95 → > 0.95 → back below 0.05); *explore the masterpieces: details, inspector, timeline, guide and quiz, then the invitation to play*.

### Unit tests added
`src/cinematic/timeline.test.ts` (timeline, reversibility, Guardian rail mapping, camera rail ends on the gameplay pose, clear hand-off spot); `src/heritage/heritage.test.ts` (sources, conservation model, persistence, decision costs); `src/heritage/learning.test.ts` (timeline/quiz sources, guide retrieval, declining uncovered questions, offline answers); `src/louvre/firstShift.test.ts` (film holds the simulation, first incident, informed decision bonus, resolve → heritage report, escalation damage); `src/website/isolation.test.ts`.

## Bugs found and fixed during testing
1. Explore panel buttons reachable behind the film (keyboard / screen reader) → film made `inert` under panels.
2. Game opening labels not clickable after the rewrite → labels clickable only while visible.
3. Details marked "discovered" when scrolled past quickly → a detail counts after ~0.9 s on screen.
4. Landscape phones: titles overlapping paintings and the timeline heading clipped → short-landscape layout.
5. Guide matched "big" to the wrong passage → size passages and synonyms.

## Not covered
Real phones and tablets, Safari and Firefox, throttled networks, and real-GPU frame rates (the test browser renders WebGL in software, ≈2–3 fps in the game, so no game FPS figure is reported).
