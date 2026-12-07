# Complete gameplay QA

All results come from scripted runs of the real build in Chrome, using SwiftShader software rendering. Raw JSON, logs and screenshots are in `evidence/` in the zip.

## How the scripts move through the game

The scripts use the game's own state hooks (`window.__louvre`, `window.__daily`) to shorten the boring parts:

- teleporting to a room instead of walking across the museum;
- extending a sighting window that would expire in slow software time;
- choosing a gallery no guard happens to protect, so a theft can be forced.

Every decision, verdict, catch and recovery goes through the same code path a player uses: buttons are clicked, keys are pressed, and the player walks into the room.

Any check that depended on a shortcut says so below. The videos use the same approach and label time-lapse segments.

| Run | Build | Result |
|---|---|---|
| Day Shift, Profile A, informed | final | completed, 543 points, report and Living Canvas correct |
| Day Shift, Profile B, harmful then corrected | final | completed, 323 points, damage recorded (condition 82) |
| Day Shift, uninformed but correct | final | completed, 371 points, same outcome as informed (condition 92) |
| Heist / suspects / pursuit / recovery (before the camera-feed fix) | earlier fix build | 24 of 25 (see note on pursuit sampling) |
| Heist / suspects / pursuit / recovery (final build, run alone) | final | **28 of 28** |
| Daily Forgery Hunt, desktop | final | **18 of 18**; the last step (reopening a solved case) checked separately, see below |
| Daily Forgery Hunt, phone emulation | final | 14 of 15 + harness crash (both explained below) |
| Night Shift, full run: seals, cryptex, wrong and right finale, restart | final | **16 of 16** |
| Night Shift dawn ending / late-deadline ending | fix build | 1 of 1 / 10 of 10 |
| Browser tests (Playwright, 20 tests) | final `74b62b1` | **20 of 20 on GitHub's runner** (Full gameplay QA run 47757815651) |
| Unit tests (Vitest) | final | 92 of 92 in 17 files |

## Mission A: conservation alarm (Room 711, Wedding Feast at Cana)

| Check | A, informed | B, harmful | Uninformed, correct |
|---|---|---|---|
| Read the Cana note on the website first | yes | no | no |
| Alarm opens and is confirmed on scene | ✓ | ✓ | ✓ |
| Evidence: sensor, doors, staff | ✓ | ✓ | ✓ |
| Decision | meter visitors and rebalance climate | plastic sheeting first | meter visitors and rebalance climate |
| Consequence text | stable canvas | "trapped moisture against the paint" | stable canvas |
| Recorded condition / access | 92 / 95 | 82 / 85 | 92 / 95 |
| Can recover after a bad call | — | ✓ (second, correct decision resolves the alarm) | — |
| Heritage report and Living Canvas reflect the call | ✓ | ✓ | ✓ |
| Data survives a restart | ✓ | ✓ | ✓ |
| Console errors | 0 | 0 | 0 |

Knowing the painting gives extra points and a line in the report ("You made this decision knowing what the canvas needs"). It does not change the outcome for the painting: a correct uninformed call gets the same condition. Mission B is the harmful choice, and its damage stays on record.

## Mission B: suspects, witnesses and CCTV

- Three suspects appear in three different galleries.
- Each suspect gets one witness note, and asking the same staff member twice adds nothing.
- The witness only describes the hat; the camera only describes the bag or tube. You need both to pick the real accomplice (yellow hat and drawing tube). The two look-alikes each share one trait.
- Recording a camera observation is refused when the feed is showing a different gallery.
- Walking into a look-alike's gallery eliminates that person: "Wrong person — the real one is still out there."
- Fixed in this pass:
  - the feed camera sat inside its own housing (black octagon over the image);
  - the alert cards covered the feed's buttons. Alerts, the chase line and the E prompt are now hidden while a feed is open.

## Mission C: pursuit

- Catching the real accomplice pays 600 points once:
  - +300 arrest;
  - +100 corroborated evidence;
  - +200 pursuit bonus.
- Repeating the catch event pays nothing.
- If the guard stops chasing, the suspect escapes ("He got away. Watch the cameras for the next sighting.").
- If the sighting expires during a chase, the chase continues.
- A second sighting spawns three new suspects after an arrest.
- **Pursuit check history:** "pursuit starts near the real suspect" failed twice in earlier runs. Both times the QA script shared the two CPU cores with video recording, so it sampled the state only every few game seconds. The guard caught the suspect between two samples, but the +200 pursuit bonus shows the chase did run. Run alone on the final build, the check passes: the chase was observed over 30 samples, starting at a gap of 7.8 m. The check was never relaxed. Video 05 shows a full chase and an escape.
- **Record camera observation:** in the contended runs, Playwright's click waited too long for stable frames. A hit-test showed the button was the top element at its own centre on all three feeds, and run alone, normal clicks recorded all three observations.

## Mission D: Missing Masterpiece

- The run failed the mission on purpose: no guard was sent, and the gallery was unguarded.
- The theft happens: "Liberty Leading the People is gone." The painting's mesh is hidden. A notice ("Temporarily removed · Security investigation in progress") takes its place; for sculptures there is also a post and tape.
- A recovery objective appears, and navigation sets a waypoint to the gallery.
- Evidence can't be collected from the wrong gallery, and one clue doesn't unlock the choices.
- A wrong lead doesn't complete the recovery. The right lead pays +500 once and puts the painting back on display.
- The shift report says "MASTERPIECE RECOVERED".
- **Not implemented:** an animated retrieval scene. The painting reappears when the correct lead is chosen; there is no cut-scene of the recovery. The videos don't pretend otherwise.

## Daily Forgery Hunt

- Three paintings with catalogue and wall views side by side. The comparison overlay was captured at 0, 25, 50, 75 and 100 %, and the UV scan works.
- Verdicts:
  - A wrong "genuine" costs one mistake. Repeating it costs nothing more (fixed in this pass; regression test added).
  - The genuine button is hidden after a wrong verdict.
- Tapping the flaw solves the case. Verdicts are locked after solving, and the result panel shows the stars, the shareable text and an expert note.
- Practice cases start fresh. Returning to today's case shows the saved result.
- The tools are labelled as simplified teaching tools. The result says the comparison is "not proof of authenticity in a real museum".
- **Marker alignment on resize:** the scripted check failed in phone emulation (0.100 → 0.126). It measures relative to the frame around the painting, which changes shape when the phone rotates. A separate check (`markers.mjs`) measured against the painting canvas itself: 0.2, 0.3 before and after, aligned.
- **Share:** the result text is copied, and the button confirms "✓ Copied — paste it anywhere". An earlier script crash came from the script reading the button by its old label; that was fixed.
- **Reopening today's solved case:** this works. "See today's result" opens "You already solved today's case" with the saved time, mistakes and streak in about 8 s. The script's last step timed out only because it waited for the minimap, which stays hidden while that panel is open. A separate probe confirmed the panel (`evidence/probe_return.jpg`).
  - **Minor issue found, not fixed:** the case card behind the panel still says "0:00 · × 0" and "Not inspected". It is listed in REMAINING_LIMITATIONS.md.

## Night Shift

- All seven seals were collected in order:
  - mona-lisa → 711;
  - sphinx → 338;
  - venus → 345;
  - victory → 703;
  - hammurabi → 227;
  - scribe → 635;
  - lamassu → 229.
- Letters DYMPARI. The finale clock starts only after the last seal, and entering Room 705 opens the finale.
- **Fixed in this pass: the finale button said "Face the thief" when it led to the cryptex or a retry.** It now says "Continue" until the choice (`74b62b1`).
- **Fixed in this pass, a soft-lock:** the finale's dialogue lines used to sit behind the finale panel, so the player couldn't continue. They now show inside the panel with a Continue / "Face the thief" button. A regression test was added.
- Cryptex:
  - a wrong word (DYMPARI) costs 10 minutes;
  - PYRAMID opens it.
- Endings: correct, incorrect, dawn (time runs out) and late deadline, plus restart.

The final run went: wrong cryptex word → PYRAMID → wrong choice ("Chase him into the dark Rotonde") → one more chance → "Seal the gallery exits" → good ending report → restart begins a fresh night (step 0, no ending). The dawn and late-deadline endings were checked on the fix build. Video 08 shows the whole sequence.

## Tour and Classic modes

- **Tour:** all levels load and the museum map opens (browser test).
- **Classic patrol:**
  - Room 711 and the Room 710 inventory in one patrol;
  - Mona Lisa presentation;
  - the Denon doorway and a second-gallery report;
  - the Daru stairs to Level 0;
  - a moving field encounter (browser tests).
- **Lateral movement:** both A/D and ←/→ follow the rotated camera, and both maps update (browser test "both lateral key pairs follow the rotated camera and update both maps").

## Living Canvas and assessment

- Living Canvas is linked in the website header and is one click away (regression test). It shows the condition and access recorded in the game.
- **Post-test gate:** the post-test unlocks only after a pre-test, a new session and a finished conservation mission. A finished mission means a correct call or a consciously chosen "no action" after the pre-test. A single wrong call that didn't finish the mission keeps it locked (regression test and unit tests).

## Shortcuts used, in full

| Shortcut | Where | Why |
|---|---|---|
| `teleport(room)` | all game runs | walking across the museum in software rendering takes many minutes |
| Extend `sightingUntil` | heist | the 75 s window runs out in slow game time |
| Pick an unguarded gallery and force a theft | heist, regression test | guard posts cover every heist target, so the theft is often stopped by chance |
| Clock install and fast-forward | videos | the timeline would otherwise take nine game minutes; labelled on screen |
