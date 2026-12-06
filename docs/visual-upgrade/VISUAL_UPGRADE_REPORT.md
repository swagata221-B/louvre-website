# Louvre Guardian — visual upgrade report

Repository: `swagata221-B/louvre-website` · base commit `c7386a4` (latest `main` when work started) · game at `/play/`

## Summary

The biggest visual weakness was the people. Every guard, visitor, suspect and watcher was a figure made of boxes and capsules. They are now rigged, animated CC0 characters with a proper guard uniform, and the crowd is a GPU-skinned instanced crowd. Rooms gained real wood grain and light-catching relief on floors and walls, and the museum has four lighting moods. The pause panel gained separate music and sound-effect volumes. On phones held sideways, the alerts list no longer covers the minimap or thumb buttons. Gameplay, missions and every existing feature are unchanged; all 82 unit tests and all 15 browser tests pass.

This is a clear step up, **not AAA**. See `REMAINING_LIMITATIONS.md`.

## By phase

| Phase | Done | Evidence |
|---|---|---|
| A — Baseline | npm ci, tsc, 82 unit tests, build, 15 Playwright tests all passed on `c7386a4`; 15 baseline views and software-renderer performance recorded | `before/`, `PERFORMANCE_BEFORE_AFTER.md` |
| B — Characters | Quaternius CC0 guards (male and female) with belt, radio, badge, ID card and shoulder mic; 11 visitor outfits with per-visitor colours and heights; licences verified and recorded | `before_after/01–05`, `ASSET_LICENSES.md` |
| C — Animation and camera | 15 retargeted clips; stride-matched walk/jog/sprint blend (no foot sliding); start/stop easing, lean and bank; jump and landing; idle look-around; radio gesture on every radio call; reach gesture on inspect; first-person eye height follows the guard; eased switch into first person | `01_CHARACTER_ANIMATIONS.mp4`, `CHARACTER_AND_ANIMATION_REPORT.md` |
| D — Environment and lighting | New oak parquet (board-by-board tone, wavy grain, figure, bevelled seams); roughness map so joints are matte and boards polished; relief from the colour maps on floors and plaster walls; softer trowelled plaster; Day, Evening, Night and Alarm-drill lighting (room lights, sky light, ambient, reflections and skylight glass all change together); paintings untouched and still spot-lit | `before_after/06–10`, `02_MUSEUM_ENVIRONMENT.mp4` |
| E — Crowd and audio | Crowd now uses the same skinned characters with walk/idle blending and per-visitor timing; music and sound effects on separate buses with separate sliders, saved between visits; all audio is generated in the browser (original, no files); output signal measured for each slider setting | `audio_test.json` |
| F — HUD | Pause panel: lighting picker and audio sliders in the existing midnight/gold palette, no wrapping; sideways phones: minimap moved left, shorter scrollable alerts, smaller thumb buttons, radio pill centred; the controls list renders as a clean two-column list (checked in the pause screenshot) | `before_after/13, 15`, `pause.jpg` |
| G — Regression | npm ci, tsc, 82 unit tests, production and Pages builds, 15 Playwright tests all pass; all four modes started and played; first mission informed/uninformed rule covered by its unit test | `COMPLETE_REGRESSION_REPORT.md` |
| H — Evidence and deployment | Focused commits authored by Swagata Mallick, no AI co-authors; pushed to `main` after checking `origin/main` had not moved; GitHub Pages deployment verified | this package |

## What was deliberately not changed

- No gameplay architecture changes, no removed features, no merged applications; `swagata221-B/museum` untouched.
- Paintings, painting conditions and the first mission logic. Studying the Cana note still gives the clue and the informed-decision reward; an uninformed correct decision still succeeds with the same painting condition (unit test `does not artificially damage a correct uninformed response` passes).
- The large dashboard was not restored. Existing AI-asset disclosures were kept.
- Low, Medium and High graphics settings remain; the number of visitor outfits scales with them (4 / 8 / 11).

## Files

- `src/louvre/characters.ts` (new): loading, retargeted clip playback, gait blending, gestures, uniform details.
- `src/louvre/crowd.ts`: skinned instanced crowd (old crowd kept as fallback).
- `src/louvre/locomotion.ts`, `src/world/createRoom711.ts`, `src/louvre/world.ts`, `src/louvre/LouvreEngine.ts`: integration, lighting moods, camera.
- `src/louvre/textures.ts`: parquet, plaster, derived roughness/relief maps.
- `src/louvre/LouvreScreen.tsx`, `louvre.css`, `sound.ts`, `music.ts`: pause panel, audio buses, phone layout, credits.
- `tools/characters/build-characters.mjs` (new): reproducible asset pipeline.
- `public/models/characters/` (new, 1.6 MB), `asset-manifest.json`, `docs/SOURCES_AND_LICENSES.md`.

## Follow-up after review (same day)

**GTA-style HUD.** Feedback: missions and dialogue should sit at the bottom, show only text, and not block the view.
- Alerts and radio lines are now bottom-centre subtitles with no panel behind them, just a soft dark outline for legibility.
- The mission card is cut to one objective line with a timer, one line of tip (or, after studying the Cana, the player's own notes), and the four choices in a row.
- The incident code, room line and empty "0 active alerts / All quiet" labels are gone; the Night Shift objective lost its card.
- On phones the text sits between the move stick and the thumb buttons.
- The informed-decision clue is unchanged in meaning, and the first-mission tests still pass.

**Day Shift pursuit (non-violent).** A fist-fight would clash with a Louvre heritage entry, so the guard gets a chase instead.
- When you come within 8 m of the real accomplice in the yellow hat, he runs through the galleries at just under sprint speed.
- Stopping him takes a sprint and cut corners. Reaching him adds a +200 pursuit bonus on top of the arrest, and he still reveals the next clue about the heist target.
- Fall 34 m behind, or take longer than 35 s, and he escapes until the next sighting.
- Look-alikes are still questioned on the spot.
- A single line shows the gap: "Stop the man in the yellow hat · 6 m".
- Evidence: `06_DAY_SHIFT_PURSUIT.mp4` and `screenshots/after_hud/`.

Tested on `ad01d13`: 82 unit tests and 15 browser tests pass. One browser test, *skip intro goes straight to the first shift*, caught a real overlap in the first HUD draft: the radio pill covered the alerts button. The layout was fixed and the test was left untouched.
