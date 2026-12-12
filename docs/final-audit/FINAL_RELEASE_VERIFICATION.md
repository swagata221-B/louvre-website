# Final release verification: Louvre Guardian / Louvre — Beyond the Frame

**Verified on:** 7–8 December 2026, re-checked 12 December 2026.

**Current commit:** `44c04f8` (12 December). It adds one change after the verified release: the arrow keys now strafe and J/L turn the camera (`23aa113`, merged via pull request #1). See §0.

**Starting point:** `23c9ba0`. Both workflows were green: Full gameplay QA run 47783924756 and deploy run 47783924681.

**Release code commit:** `665b966`. The commit that adds this report changes documentation only.

**How it was tested:** in Chrome with SwiftShader software rendering, in a cloud container with no GPU.

- **Phone results are Chrome emulation.**
- **One real-hardware check:** after deployment, the live site was opened in the owner's own Windows laptop, through the Claude desktop app's built-in browser (Intel Arc integrated GPU, Direct3D 11, 1024×768 window, pixel ratio 1.5). That browser pane was hidden at the time, so frame rates from it are throttled and are not reported.
- **No phone, no human participant and no organiser approval is claimed anywhere in this report.**

## 0. Re-check on 12 December: `44c04f8`

| Check | Result |
|---|---|
| CI on `44c04f8` | Full gameplay QA **success** (push run 48582519041, nightly runs 48613137019 and 48859561080); deploy to Pages **success** (48582518997) |
| Unit tests, local | **95 / 95**; `tsc -b` passes |
| New controls, real key presses (8 checks) | **8 / 8**. ← and → strafe without turning; ↑ walks; J and L turn without moving; an arrow key cancels map auto-walk; arrows do nothing during the opening; the pause menu lists "WASD / Arrow keys" and "J / L" |
| Leftover old-control text | None. README, the in-game controls list and the accessibility report all describe arrows as movement |
| J/L clashes | None: no other binding uses J or L |
| InnovArt 2027 rules | Unchanged on the official Devpost page: submit by **2 Jan 2027, 12:00 pm EST**, register the presentation through the Google Form by the same time, and present online on 3 Jan |

The manual sessions in §2 ran on `665b966`, before this change, and steered with ← →, which turned the camera at that point. The controls check above replaces them for movement. Nothing else in the game changed.

## 1. Automated tests

| Suite | Result |
|---|---|
| TypeScript (`tsc -b`) | pass |
| Unit tests (Vitest) | **95 / 95**, 18 files (94 before, plus 1 regression test added in this pass) |
| Browser tests (Playwright, 21), local, fresh build | **21 / 21** (12.6 min) |
| Full gameplay QA (GitHub) on `665b966` | **success**: 95 unit + 21 browser tests (run 47885119035) |
| Deploy to GitHub Pages on `665b966` | **success** (run 47885119110); the live game serves the fixed bundle (`game-BC3ASxeZ.js`) |

**One local mistake, corrected:** the first local browser run reported a failure in "active study hides practice quiz feedback". The cause was a stale local `dist/` folder built before `ae11c49`, not the site. After a rebuild the test passes. GitHub always builds fresh, so CI was not affected.

## 2. Manual gameplay: real keyboard, mouse and wheel input

The scripts pressed keys, turned the mouse wheel and clicked like a player. They read the game state only to record results, the way a player reads the HUD.

**One exception:** to tap the forger's mistake, the script read where the mistake is, because a script cannot find it by eye. No teleports or state changes were used.

| Mode | What was done | Result |
|---|---|---|
| Cinematic opening | Start playing; scrolled with the mouse wheel through the Mona Lisa, Cana and control chapters; clicked **Take control** | ✓ The handover works and the overlay is removed. 11.3 s from the click to the HUD in software rendering; real hardware not measured. |
| Movement | W forward, ← turn, D strafe | ✓ 3.7 m forward and 2.4 m sideways |
| Conservation (Day Shift) | E on the Cana; three evidence checks in the alert card; *Limit entry…*; dispatch | ✓ Resolved, +386 points. Escape opens the pause menu. |
| Forgery Hunt | Map search → Auto-walk to room 944, then steered with the keys; E; overlay comparison; "It's genuine". Same for room 946, then tapped the mistake. | ✓ 3 stars, no mistakes. **Bug found:** the overlay comparison opened out of view (fixed, see §4). |
| Virtual Tour | Map search "711" → Auto-walk; steered to the Mona Lisa; E | ✓ "Learn about Mona Lisa"; the card opens |
| Night Shift | Map → Auto-walk to 711; E "Take the seal"; pause → restart | ✓ Seal 1 taken; restart returns to step 0 |

**Pursuit and the Missing Masterpiece** need a 9-minute game timeline and long chases. At about one frame per second they cannot be played by hand here, so they ran in the existing scripted QA, which teleports and extends sightings (stated in its notes). Release run: **25 of 28**.

- **Working:** suspects, witnesses and CCTV (all three feeds, real clicks); look-alike elimination; escape; theft, with the stolen painting visibly removed and restored; recovery +500 once; the "Masterpiece recovered" report.
- **The 3 failures** are the catch checks:
  - in this run's random layout, the suspect gained ground on the scripted chaser, from 1.5 m to 12.7 m in 18.7 game-seconds;
  - the script steers in a straight line, while the suspect runs at 6.4 m/s against the guard's 7.4 m/s sprint and can only be caught by cutting corners;
  - the previous final run caught him (28 of 28), and so does video 05.
  - **Whether a person can reliably catch him is untested**; it needs a human playtest.

The full Night Shift ending sequence (cryptex, wrong and right endings, restart) was scripted in the previous audit, 16 of 16, and runs in CI (`regressions.spec.ts`).

## 3. Performance

All runs were in a 1366×768 window in software rendering, on an otherwise idle container. "Before" is `1105598` (before the texture change); "after" is the release build.

| Setting | Download at playable | Time to playable | After 45 s of play | Median frame | JS heap |
|---|---|---|---|---|---|
| Medium (default on laptops), before | 19.05 MB | 23.2 s | 19.05 MB | 933 ms | 183 MB |
| Medium, after | 19.06 MB | 23.6 s | 19.06 MB | 933 ms | 184 MB |
| High, before | 31.94 MB | 45.1 s | 31.94 MB | 2667 ms | 223 MB |
| High, `4e8d476` (as shipped) | 27.79 MB | 48.1 s | 36.22 MB | 2783 ms | 194 MB |
| High, after the fix | 27.79 MB | 47.7 s | 36.22 MB | 3083 ms | 194 MB |

- **The texture change does nothing on Medium,** the default setting for laptops (phones default to Low).
- **On High** it cuts the download before play from 31.9 to 27.8 MB. The total after the 4K upgrade is 36.2 MB: higher, because each atlas is downloaded at both 2K and 4K.
- **The previous audit's "57 s to playable"** was measured while videos were recording on the same machine. On an idle machine, Medium is ready in 24 s.
- **Frame rates:** the frame times only show that software rendering runs at about 1 frame per second on Medium; they say nothing about real GPUs.
- **"Without freezing" on High cannot be judged here,** because every frame already takes about 3 s. The longest frame went from 3.1 s to 3.4 s within that noise. A 4K texture upload on a real GPU still needs checking (see §7).
- **Real laptop (Intel Arc, live site, High):**
  - the HUD was up when checked 42 s after clicking Start playing. The checks were spaced by fixed 10 s waits, so the real load time is shorter; it was not timed;
  - all five atlases read back as 4096 px on the GPU about 20 s later;
  - no WebGL errors (only Direct3D shader-compiler warnings);
  - 27.9 MB transferred, 34.5 MB before compression;
  - JS heap 191 MB.
  - **Frame rate and smoothness were not measurable,** because the pane was hidden.
- **Website:** load event in 76–92 ms from a local server; no horizontal overflow at 1920, 1366, 390 or 844 px wide; no console errors.

## 4. Bugs found and fixed in this pass

| # | Bug | Evidence | Fix (commit) |
|---|---|---|---|
| 1 | **High quality never showed the 4K paintings on the walls.** The upgrade wrote 4K images into textures that already had 2K storage on the GPU. WebGL rejected every upload ("GL_INVALID_VALUE: offset overflows texture dimensions", 25 times), yet 8.4 MB of 4K files were still downloaded. | GPU readback: a pixel beyond 2048 px was empty in all 5 atlases before the fix and had colour in all 5 after it, in software rendering and on the live site on the owner's Intel Arc laptop. A unit test fails without the fix. | Dispose the texture before swapping the image (`42a6f2f`) |
| 2 | **Forgery Hunt: "Compare by overlay" seemed to do nothing.** The comparison opened below the visible part of the panel: only its top edge showed at 1366×768, none of it at 1024×600. | Measured at 4 sizes | The panel scrolls to the slider when the comparison opens (`414d781`) |
| 3 | **Phones held upright: alert choices covered Sprint, Jump and the move stick, and the minimap covered Map/CCTV.** Tapping Jump hit an alert option instead. | Emulated 390×844, boxes before and after; landscape boxes identical before and after | CSS for portrait only (`665b966`) |

Nothing else was changed in the source. No gameplay features were added.

## 5. Other verification

**Entrance hall (`4e8d476`):**
- The new stone inlays render, without z-fighting.
- They are very faint: a before/after pixel difference finds them, but you would have to look for them.

**Practice quiz lock and assessment.** Real clicks in two fresh browser profiles; **16 of 16 checks** passed.
- The quiz is open before enrolling and paused from the moment the study begins, including after a reload.
- The post-test stays locked until the conservation mission is finished in the game, in the same profile. After that the post-test unlocks, the result shows and the quiz comes back.
- **CSV:** the export downloads with the expected 9 columns and one row, `mission_observed` true.
- **Withdrawal:** the quiz comes back in both open tabs (storage event) and the stored study data is deleted.

**`scripts/analyze-study.py`:**
- **Synthetic data:** run on five files named `SYNTHETIC-TEST-*.csv`, covering an exact duplicate, a conflicting duplicate, mission not observed, wrong question count, an out-of-range score, a non-numeric score, a missing completion date, a BOM, and an empty file.
  - It returned 3 valid pairs and 6 rejected records; mean before 3.00, after 3.33, change +5.56 points.
  - All of these match hand calculation.
- **Real browser export:** also processed correctly. `tools/study/aggregate.mjs` agrees.
- **None of these numbers are participant results.**

**Audio.** Measured on the audio thread, so slow frames don't affect it. These are levels, not a listening test.

| Sound | Level |
|---|---|
| Website ambience | RMS 0.042 (−27 dBFS) |
| Game opening music | median −35.5 dBFS, peaks −15.5 dBFS |
| In-game music | median −44 to −50 dBFS, 95th percentile about −33 dBFS. The score is sparse, so it is quiet between phrases. |
| Footsteps (music off) | peaks −32 dBFS |
| Radio burst | peaks −29 dBFS |
| Alarm | peaks −17 dBFS |

Everything plays and is mixed under the alarm. In-game music is quiet compared with typical games: **check it by ear** on the presentation laptop's speakers. I did not change the mix without a listening test.

**Accessibility (axe-core):**
- **0 violations** on the website (top and scrolled) and in the game (start screen, HUD, pause menu).
- Keyboard focus is visible, no horizontal overflow at 200 % zoom, and nothing animates with reduced motion.
- **HUD overlap:** none at 1920×1080, 1366×768 or 844×390 (emulated phone, landscape). Portrait was fixed (§4).

## 6. Remaining limitations

- **Not done:**
  - physical phones and tablets;
  - Firefox and Safari;
  - a real-GPU frame rate and the High-quality upload hitch (the one real-laptop check ran in a hidden pane);
  - a screen-reader pass;
  - a listening check;
  - a human playtest of the pursuit.
- **No learning-study data exists yet;** the tooling is ready.
- Every chase can't necessarily be won by straight-line pursuit; whether that is too hard for players is untested.
- **High quality downloads 36 MB in total.** Medium is the sensible demo setting.
- The entrance inlays add little you can see.
- Smaller items carried over from the previous audit:
  - the case card behind a reopened solved Forgery Hunt case still says "0:00 · × 0";
  - recovery puts the painting back without a cut-scene;
  - game visuals are stylised.
- **Presentation registration and the Devpost entry are not done.** Both are due **2 January 2027, 12:00 pm EST (23:00 Dhaka)**.

## 7. Device checklist for the project owner

Record the device, OS and browser version for each line, and write "not done" rather than leaving a line blank.

1. **Presentation laptop, Chrome, Medium:**
   - time from **Start playing** to the HUD (with a stopwatch);
   - the frame rate from the in-game graphics setting or DevTools → Rendering → FPS meter, while walking in Room 711.
2. **Same laptop, High:**
   - play for 60 s and note any visible hitch when the wall paintings sharpen (about 15 s in);
   - check in DevTools → Console that no `GL_INVALID_VALUE` appears.
3. **Keyboard:** walk with the arrow keys, turn with J and L, and check that it feels natural to someone who hasn't read the controls. If judges will use the keyboard, mention J/L or mouse-look in the demo.
4. **The opening:**
   - scroll the opening with the trackpad, click **Take control**, and note how many seconds pass before you can move;
   - press **Skip intro** on a second run.
5. **Sound** on the laptop speakers at your normal volume:
   - website ambience after *Enable sound*;
   - game music in Room 711;
   - footsteps (walk with music off);
   - a radio burst (click *Next* on the radio line);
   - the alarm.
   - For each, note whether it is clearly audible, too quiet or too loud.
6. **iPhone (Safari) and Android phone (Chrome), landscape and portrait:**
   - load on Low;
   - finish the humidity alarm using only touch;
   - tap Sprint and Jump while the alert is open (portrait especially);
   - open the map;
   - return to the website.
7. **Forgery Hunt on the laptop:** open a suspect, press *Compare by overlay* (the slider should appear without scrolling), and drag it to both ends.
8. **Assessment, in a fresh browser profile:** enrol → pre-test → check that the practice quiz says "paused" → finish the alarm in the game → post-test → export CSV → delete. Don't keep that CSV with real exports.
9. **Pursuit, played by a person:** try to catch the accomplice three times. Write down caught or escaped and roughly how long each took.
10. **Firefox:** load the website and the game once on the laptop.
11. **Backup:** have videos 01–10 on the laptop for the demo, available offline.

## 8. Submission materials review

**Devpost draft and judge Q&A:**
- **Updated in this pass:** test counts are now 95 unit and 21 browser tests, and load times are 24 s on Medium and about 48 s on High, both on CPU-only rendering.
- **Thumbnail and trailer:** `docs/FINAL_SUBMISSION_MATERIALS.md` specifies a 16:9 thumbnail and a 45-second trailer, but `FINAL_PRESENTATION_SCRIPT.md` specifies 3:2 and 60 seconds. Pick one and check the thumbnail ratio Devpost's upload form asks for; I could not confirm it from an official source.
- **AI disclosure:** both drafts disclose AI-assisted development and reconstructions and say there is no Louvre affiliation. Keep that wording.
- **Learning study:** neither draft claims study results. Keep it that way until real data exists.

**The seven-minute script:**
- The segments add up to 7:00 (0:00–6:15 plus 45 s for the assessment).
- Pre-load the game before speaking, on **Medium**, not High.
- In the montage, say "here a guard catches him", not "you always catch him".

**Judge questions to rehearse in addition to the existing 35+:**

1. **What did you actually measure about learning?**
   Nothing yet. The study tooling is built and was tested only with labelled synthetic data. We will report real results only if we collect them, and they will be descriptive, with no control group.
2. **Does it run on a school laptop or a phone?**
   We have measured software rendering (24 s to playable, about 1 frame per second) and phone emulation, not real devices. The checklist in §7 is what we will have done by the presentation.
3. **What broke in your last week?**
   High quality silently kept low-resolution textures because of a GPU upload error. We proved it with a GPU readback, fixed it and added a test.
4. **Why is the thief faster than me?**
   By design he runs just under your sprint speed, so you catch him by cutting corners. A human playtest will tell us whether that's too hard.

## 9. Competition scorecard (evidence-based)

The organisers publish four criteria and no weights. Equal weights (25 each) are **my assumption**.

| Criterion | Score | Evidence |
|---|---|---|
| Impact | 15 / 25 | Clear learning loop and an ethical, tested study pipeline (16/16 checks), but no participant data. |
| Creativity and innovation | 20 / 25 | The learn → decide → the painting remembers loop and Living Canvas are distinctive; 3D virtual museums are not new (GOART won in 2026). |
| Execution | 21 / 25 | All modes work by real input or scripted QA, 95 + 21 tests and a green deploy. One real rendering bug and two layout bugs were found and fixed in this pass. Not measured on real devices; game visuals are stylised. |
| Presentation | 16 / 25 | Script times to 7:00; videos and a backup exist; depends on rehearsal, the device checks and the open thumbnail/trailer decision. |
| **Total** | **72 / 100** | Up 1 from the previous audit, because the release is better verified. No placement is predicted. |

## 10. Verdict: **CONDITIONAL GO**

No critical bug remains. Every mode works, and the three bugs found in this pass are fixed and verified.

It becomes a **GO** once:
1. the §7 device checks are done on the presentation laptop and at least one phone;
2. the sound passes a listening check;
3. a person has tried the pursuit;
4. the entry is registered and submitted before **2 January 2027, 12:00 pm EST**.

Real study data would raise Impact, but its absence doesn't block the entry, as long as the materials keep saying it is pending.
