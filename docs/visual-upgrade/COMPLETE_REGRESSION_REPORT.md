# Complete regression report

Final commit tested (see the follow-up note at the end for the later HUD and pursuit commits): `65dd8f5` (all upgrade commits on top of `c7386a4`). Machine: Linux cloud container, 2 CPU, no GPU; browsers: Google Chrome with SwiftShader.

## Automated pipeline (same script before and after)

| Step | Before (`c7386a4`) | After (`65dd8f5`) |
|---|---|---|
| `npm ci` | pass | pass |
| `npx tsc -b` (type-check) | pass | pass |
| `npm test` (Vitest) | 16 files, 82 tests passed | 16 files, 82 tests passed |
| `npm run build` | pass | pass |
| Playwright end-to-end (`--workers=1`) | 15 passed | 15 passed |
| GitHub Pages build (`BASE_PATH=/louvre-website/`) | pass | pass |

No test was deleted, skipped or weakened, and no locator needed changing.

### End-to-end tests (all passed after the upgrade)

- tests/e2e/cinematic-opening.spec.ts:6:1 › the game opening plays forward and back, opens a masterpiece and hands over to gameplay
- tests/e2e/cinematic-opening.spec.ts:34:1 › skip intro goes straight to the first shift
- tests/e2e/grand-louvre.spec.ts:3:1 › the Grand Louvre tour loads every level and opens the museum map
- tests/e2e/vertical-slice.spec.ts:3:1 › demo user can complete Room 711 and reconcile the Room 710 inventory in the same patrol
- tests/e2e/vertical-slice.spec.ts:99:1 › demo user can inspect the Mona Lisa presentation
- tests/e2e/vertical-slice.spec.ts:137:1 › the Denon patrol crosses the doorway, completes a second-gallery report and returns
- tests/e2e/vertical-slice.spec.ts:183:1 › the Square Room and Daru stairs connect Level 1 to an inspectable Level 0 landing
- tests/e2e/vertical-slice.spec.ts:221:1 › priority shift supports artwork inspection and a moving field encounter
- tests/e2e/vertical-slice.spec.ts:272:1 › both lateral key pairs follow the rotated camera and update both maps
- tests/e2e/website.spec.ts:10:1 › the website never loads the game
- tests/e2e/website.spec.ts:22:1 › the film plays forward and in reverse, and the doors open with the scroll
- tests/e2e/website.spec.ts:38:1 › explore the masterpieces: details, inspector, timeline, guide and quiz, then the invitation to play
- tests/e2e/website.spec.ts:66:1 › new cinematic corridor and Salle des États appear and reverse
- tests/e2e/website.spec.ts:79:1 › mobile visitors can navigate directly to the exhibition
- tests/e2e/website.spec.ts:90:1 › optional study requires consent and a complete pre-test

## The first mission, *The Fragile Masterpiece*

- Unit test `does not artificially damage a correct uninformed response` runs the Room 711 humidity incident twice, once without and once after studying the Cana conservation note. Both correct decisions leave the Cana at condition 92, and the decision is recorded as informed only when the note was studied: passed.
- `turns a decision into persistent consequences and opens the heritage report` and `escalation without a response damages the canvas`: passed.
- End-to-end `demo user can complete Room 711 and reconcile the Room 710 inventory in the same patrol` and `skip intro goes straight to the first shift`: passed.
- The upgrade does not touch mission logic, painting conditions or the knowledge transfer from the website. The only store change adds a gesture call (radio, inspect) that does nothing if the engine lacks it.

## Every mode, played in the browser on the upgraded build

| Mode | Loaded | Player moved with keyboard | Rigged guard | Console errors |
|---|---|---|---|---|
| First shift (Room 711 mission) | yes | yes (walk, jog, sprint, jump in capture and video) | yes | none |
| Day Shift: Operation Chameleon | yes | yes (video 03, CCTV control room opened and closed) | yes | none |
| Night Shift: The Seven Seals | yes | yes (video 04, torch and UV lamp) | yes | none |
| Virtual Tour | yes | 2.6 m in 3 s (software renderer) | yes | none |
| Daily case (Forgery Hunt) | yes | 3.2 m in 3 s | yes | none |
| Phone layout 844×390 | yes | 15.7 m from a 4.5 s left-thumb drag sent as real touch events (video 05); mouse input is ignored there by design | yes | none |

## Audio (measured, not assumed)

A meter running on the browser's audio thread measured the signal reaching the speakers during play (`audio_test.json`):

| Setting | While | Output level (RMS) | Peak |
|---|---|---|---|
| Music 100%, effects 100% | sprinting | 0.0124 | 0.104 |
| Music 0%, effects 100% | sprinting (footsteps only) | 0.0017 | 0.034 |
| Music 0%, effects 100% | standing still | 0 | 0 |
| Music 0%, effects 0% | sprinting | 0 | 0 |
| Music 100%, effects 0% | standing still (music only) | 0.0133 | 0.109 |

The two sliders control separate buses, and both settings were still saved after a page reload. This shows the browser produces sound and the controls work; it was not checked by ear on speakers.

## Graphics settings

Low, Medium and High were each loaded in Room 711 on both builds (see `PERFORMANCE_BEFORE_AFTER.md`); all three still render and differ in draw calls and effects.

## Known non-regressions noted during testing

- Low runs slower than Medium in software rendering; this already happened before the upgrade.
- End-to-end tests rewrite the screenshots in `output/screenshots/`; those were restored after each run, so they are not part of the commits.

## Follow-up: GTA-style HUD and Day Shift pursuit (`ad01d13`)

Full pipeline run again: npm ci, tsc, 82/82 unit tests, build, 15/15 Playwright, Pages build, all pass. The pursuit was also played end to end in the browser: the accomplice ran at 8 m and was stopped after about 4 seconds of game time, and the arrest, +200 bonus, score of 500 and wing clue were all recorded in the game state.
