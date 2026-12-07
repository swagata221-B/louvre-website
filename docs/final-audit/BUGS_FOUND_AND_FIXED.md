# Bugs found and fixed

Baseline: `56ad059` (latest `main` when the audit started; 87 unit tests and 15 browser tests passed).
Fix commits: `964d757`, `dcf7fd6`, `d1052e7`, `d6d7046`, `c08701a`, `aaf55e4`, `33e855f`, `74b62b1`, plus the report commit at the end.
Every fix has a regression test: unit tests, or `tests/e2e/regressions.spec.ts`.

## Critical

| # | Bug | How it was found | Fix | Test |
|---|---|---|---|---|
| 1 | **The Night Shift could not be finished.** Entering the Galerie d'Apollon opened the finale panel, which said "Read the messages below…" and waited for its lines to be read. But a 5 December change hid the subtitle bar whenever a panel is open. The finale also pauses the game, so Space did nothing. The player was stuck. | Played all seven seals, then the finale, in the browser. The panel stayed on "Read the messages below…" with no messages visible. | The finale lines now show inside the panel with a **Continue** button (last line: **Face the thief**), then the cryptex. | `regressions.spec.ts`: "Night Shift finale shows its lines in the panel and reaches the cryptex" |

## Major

| # | Bug | Fix | Test |
|---|---|---|---|
| 2 | **Theft only existed in text.** After a theft, the work stayed on the wall or plinth. Highlight sculptures were merged into the room's batched mesh, so they could not be removed. | Highlight sculptures and the crown are now separate meshes. A theft hides the work and puts up a "Temporarily removed · Security investigation in progress" notice: on the empty wall for paintings, or on a post with yellow tape around the plinth for sculptures. Recovery restores the work and removes the notice. Radio, clues and the evidence log name the missing work. | `regressions.spec.ts`: "a theft empties the display and recovery puts the work back"; QA script checks `visible:false` after the theft and `true` after recovery |
| 3 | **Suspect evidence gave the answer away.** The radio said "only the real one wears a yellow hat". Camera notes said "Matches the witness description", and the hat could be seen from across the room. Witnesses and cameras added nothing. | The accomplice now has two traits: a yellow hat **and** a drawing tube. Each look-alike shares exactly one trait. Staff describe the hat; cameras show the tube. You need both. Statements vary between three wordings. | `mystery.test.ts`: two-trait identification (each decoy has exactly one trait; witness never mentions the tube; camera never says "match") |
| 4 | **The post-test unlocked after any decision.** One wrong click in the humidity alarm counted as completing the mission. | The post-test now unlocks only when the Cana incident has finished after the pre-test (resolved by a correct response, or escalated). | `study.test.ts`: three gate cases; `regressions.spec.ts`: "post-test stays locked after a wrong call…" |
| 5 | **Calling the same fake genuine twice stacked mistakes.** The "It's genuine" button stayed visible after a wrong call. | A repeated genuine verdict on a fake is ignored, and the button disappears after the first wrong call. | `regressions.spec.ts`: "calling the same fake genuine twice costs one mistake" |
| 6 | **Bottom HUD lines overlapped.** The E prompt sat on top of the alert card, and the chase line overlapped the radio subtitle. | Alerts, radio line, chase line and E prompt now stack upwards using measured heights (CSS variables updated by ResizeObserver, reset on unmount). The E prompt is plain text, like the rest of the bottom HUD. | Visual check (screenshots `after_D2_target_gallery.jpg` and later) |
| 7 | **The torch washed pale marble to white** (Daru staircase, Venus de Milo). | Torch power drops when a plinth or wall is close in front (it marches the floor plan along the beam), and night-time reflections are lower. Average screen brightness at the Daru staircase went from 142 to 114 out of 255. **This is better, not fully fixed:** the white stone still reads very bright up close. | Measured from screenshots |
| 8 | **The finale room was almost black** (mean brightness 8.6 out of 255). | Once the last seal is taken, the Galerie d'Apollon alarm pulses red, which lights the room and leads the player there. | Screenshot `night_finale_line.jpg` |

## Minor

| # | Bug | Fix |
|---|---|---|
| 9 | Living Canvas, the main innovation, was only reachable from the chapter menu (item 08) and one link in the collection intro. | Added to the site header next to Exhibition and Guide. Browser test added. |
| 10 | Website ambience produced a measurable signal (RMS ≈ 0.05) but only from 130–330 Hz sine tones, which phone and laptop speakers barely reproduce. This explains the earlier "no sound" report. | Added an upper octave (392–659 Hz, triangle waves) and opened the filter from 850 Hz to 2.4 kHz. |
| 11 | The "AI-generated image" label had `aria-hidden="true"`, so screen readers never announced the disclosure. | Removed. |
| 12 | The climate decision buttons had accessible names ("Meter visitor entry…") that differed from their visible text ("Limit entry and adjust ventilation gradually"). This fails WCAG 2.5.3 (Label in Name), and voice-control users could not say what they see. | The accessible name is now the visible text. |
| 13 | The wrong-pigment forgery flaw painted an electric-blue blob visible at a glance; the dark-retouch flaw was similarly heavy. | Hue shift 150° → 95°, saturation boost 1.7× → 1.25×, retouch 0.45/2.1 → 0.6/1.7. Still visible in the side-by-side and overlay, but you have to compare. |
| 14 | The forensic panel did not say its tools are simplified. | One line: "The overlay and UV scan are simplified teaching tools, not real authentication methods." The result panel already said so. |
| 15 | Conservation checks inside the text-only alert card had a dark box behind them, against the cleaner HUD agreed earlier. | Text with outlined buttons, like the rest of the card. |
| 16 | The Hall Napoléon looked empty. | Benches in a ring, four wayfinding pylons (Denon, Sully, Richelieu, Exit) and the pyramid's lattice shadow on the floor. |
| 17 | `asset-manifest.json` listed a "TBD" guard model. | Marked superseded by the CC0 characters. |
| 18 | The CCTV feed camera sat inside its own housing, so a black octagon covered part of every feed (found reviewing video 04). | The view now sits 0.45 m in front of the housing. Commit `33e855f`. |
| 19 | While a feed was open, alert cards covered the feed's own buttons ("Record camera observation"). | Alerts, the chase line and the E prompt hide while a feed is open; the REC bar clears the case file. Commit `33e855f`. |
| 20 | The game screen had no main landmark or heading (axe "region" and "page-has-heading-one"). | The shell is a `<main>` with a hidden "Louvre Guardian" heading. Commit `33e855f`. |
| 21 | The finale's last line always said "Face the thief", even when it led to the cryptex or to a retry after a wrong choice. | It says "Continue" until the thief is actually in front of you. Commit `74b62b1`. |

## Checked and not a bug

- **Profile B decision history:** after a harmful call, a correct call can still be made (the control room rejects the first). Both decisions are listed in the Heritage Report, and both effects apply: condition −10 from the sheeting, access −5 from metering. The report shows the whole history, not just the last call.
- **Correct uninformed decision:** condition 92, the same as an informed correct decision. No artificial penalty; the informed player only gets the +100 bonus.
- **Repeat classification, repeat evidence, repeat capture, repeat recovery:** no extra points in any case (checked by script).
- **Lateral movement:** the existing browser test "both lateral key pairs follow the rotated camera and update both maps" passes.

## Found during QA, not changed

- Guards patrol between posts that include every possible heist target, so a theft is often stopped by whichever guard happens to be in the room at 9:00. That makes the Missing Masterpiece hard to reach on purpose. The design question (fewer posts in target rooms?) is left to you.
- The website quiz uses the same six questions as the study and shows answers immediately. See EDUCATIONAL_IMPACT_PROTOCOL.md.
