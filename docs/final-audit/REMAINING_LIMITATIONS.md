# Remaining limitations

What is still not done or not known after this audit. Nothing here is hidden elsewhere.

## Pending: needs a person or a device

1. **Learning study: no data.** The workflow, gate, export, deletion and aggregation tool are tested, but no adult volunteer has taken part. Any learning claim needs this.
2. **Physical devices: not tested.**
   - Phone layouts were tested in Chrome device emulation only (390×844 and 844×390, touch events).
   - No iPhone Safari or Android Chrome run on a real device.
   - Firefox, Edge and Safari were not available here: the Playwright Firefox download was blocked by the sandbox network.
3. **Real-hardware performance: unknown.** Every frame-rate figure is from a software renderer on 2 CPU cores with no GPU (about 0.7–2.8 fps, depending on the scene). On that machine the game took 57 s to become playable.
4. **Audio: not checked by ear.** Output was measured (levels and spectrum), and the website ambience was rebalanced so it carries energy that small speakers can play. Nobody has listened on real speakers in this audit.
5. **Screen readers: no manual pass.** The automated axe scan is clean on the website and the game start screen.

## Known design issues (not fixed, by choice or for lack of time)

6. **The Missing Masterpiece is hard to trigger on purpose.** Guards patrol posts that include every heist target, so whoever happens to be in the target room at 9:00 often stops the theft. Reducing guard posts in target rooms would make the recovery mission come up more often; that changes balance, so it is your call.
7. **The website quiz shares the study's six questions** and shows answers immediately. The protocol tells participants to skip it during the study; the code does not prevent it.
8. **Night Shift brightness.** The torch now dims near obstacles and night reflections are lower, but white marble up close still reads very bright (mean screen brightness 114 out of 255 at the Daru staircase, down from 142). The finale room is now lit by a red alarm.
9. **Game visuals.** Characters are stylised CC0 low-poly figures. The Hall Napoléon has more in it now (benches, signs, the pyramid's shadow), but it is still sparse next to the real hall. There is no foot IK on stairs.
10. **Load size.** The game downloads about 19 MB on first start, mostly painting images and 2K texture atlases. Compressed GPU textures would help phones.
11. **The torch, alarm and some HUD text are tuned by eye** on screenshots, not on a real display.
12. **Pursuit balance:** tuned against the 7.4 m/s sprint (suspect 6.4–7.0 m/s, 8 m trigger, escape at 34 m or 35 s). Not play-tested with real players. Chases in the large Hall Napoléon end at walls quickly.
13. **Witness wording:** three variants per trait. Repeated sightings will reuse them.
14. **Forgery Hunt, reopening a solved case:** the saved result appears correctly, but the case card behind it still reads "0:00 · × 0" and "Not inspected", and the world behind the panel is not drawn until you close it. This is cosmetic, found late, and was not changed.
15. **Recovery is shown, not animated.** The work reappears when the correct lead is chosen; there is no carry-back animation, by design, so we do not fake one.

## Process notes

- The QA scripts change game state directly (time, heist target, sighting window) to reach late events quickly: the software renderer runs game time about 3× slower than wall time. Every scripted shortcut is listed in COMPLETE_GAMEPLAY_QA.md. The behaviours under test (rewards, gates, display) are the real ones.
- The videos use a frame-stepped clock so motion plays at true game speed. Long waits are shown as labelled time-lapse. They are not live screen recordings.
- The competition rules page publishes no AI, licensing or existing-project policy. Ask the organisers.
