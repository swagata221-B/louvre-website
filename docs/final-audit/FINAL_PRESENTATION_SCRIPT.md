# Final presentation script

**Official format:** 10 minutes in total, including about 3 minutes of Q&A (InnovArt 2027 overview page). That leaves **7 minutes** to present. Rehearse with a timer; the timings below add up to 7:00.

**Setup:**
- Fresh Chrome profile.
- Two tabs open: the website at the top, and the game at its start screen with Medium quality.
- Sound on.
- Backup video in a third tab.
- Close everything else.

| Time | On screen | Say (in your own words) |
|---|---|---|
| 0:00–0:35 | Website title, then scroll through the doors | "Most online museum visits stop at looking. We wanted to find out whether something you learn about a painting online could change what you do when that painting is at risk." |
| 0:35–1:20 | Scroll into Room 711, then the Cana section | "This is the Salle des États. The architecture here is an AI-generated reconstruction, labelled on screen; the paintings are genuine public-domain reproductions. Scroll through the Cana and you reach this detail: canvas is fabric stretched on a frame, and it moves when the air gets damp." |
| 1:20–1:50 | "The painting remembers" sliders | "Here you can push light, humidity and crowd size and watch an illustrative model react. It's a teaching model, not real conservation data, and it says so." |
| 1:50–3:50 | Game tab → Start playing → skip intro → humidity alarm | "Now the game. My first shift starts in the same room, with a humidity alarm beside the Cana." Open the investigation and click the three checks. "Sensor history, the doorway, the staff. The checks are optional." Read the four choices. "Close the room, limit entry and fix the ventilation, cover the canvas, or wait. Because I read about canvas on the website, I know covering it traps moisture." Choose *Limit entry*. "Informed decision bonus, investigation bonus. And here's the important part: a player who picks the same thing without reading gets exactly the same outcome for the painting. Knowing earns points. Not knowing is never punished." |
| 3:50–4:40 | Heritage Report → "Return to exhibition · see Living Canvas" | "After the shift, the Heritage Report lists every decision. Then back to the website: Living Canvas. The painting's simulated condition and visitor access carry over between visits. If I had hung plastic over it, this slider would show the damage." Drag the slider. |
| 4:40–5:30 | Quick montage: suspects case file → chase, missing artwork notice, Forgery Hunt overlay | Prepare these beforehand, or play them from the backup video. "There's more to the shift: find the accomplice with the hat and the drawing tube using staff and cameras, and chase him through the galleries. If the theft succeeds, the work is gone from its plinth until you trace it. There's also a daily Forgery Hunt and a Night Shift mystery." |
| 5:30–6:15 | Repository README / Actions page | "It's TypeScript, React and three.js, two separate pages that share browser storage, so no server is needed. There are 92 unit tests and 20 browser tests, and the browser tests caught real bugs, including a Night Shift ending nobody could reach." |
| 6:15–7:00 | Learning assessment section | "To check whether it actually teaches anything, we built an optional pre- and post-test for adult volunteers. The post-test only unlocks after you finish the mission." *Only if you have real data:* "With N volunteers, scores went from X to Y out of six. That's a pilot, so it shows change, not proof." *If not:* "We're running the pilot now; the protocol and analysis tool are in the repository." "Discover, understand, protect, reflect. Thank you." |

## If something breaks

| Problem | What to do |
|---|---|
| The game is slow to load (it downloads about 19 MB; time it on the presentation laptop beforehand) | Load it before you start talking. If it is still loading, keep talking over the loading screen about how the game is built. |
| WebGL fails or the projector machine has no GPU | Switch to the backup video at the same point. Say "I'll show the recording so we stay on time." |
| No sound | Mention it once and carry on; the demo doesn't depend on audio. |
| You lose your place | Jump to the Living Canvas tab. It works on its own, and it is the core idea. |

## Rehearsal checklist

- [ ] Two full timed run-throughs of 7:00 or less.
- [ ] Fresh browser profile ready; Cana conservation detail already read in it, for the informed path.
- [ ] Backup video tested on the same machine.
- [ ] Presentation registered through the Google Form before 12:00 pm EST on 2 January (23:00 Dhaka).

## Thumbnail concept (Devpost cover, 3:2)

- **Image:** a real screenshot from the Living Canvas slider on the Wedding Feast at Cana. The left half shows the protected canvas, the right half the damaged one (plastic-sheeting path), with the slider handle in the middle. Take it from the live site, not from a generated image.
- **Title** in the website's Cinzel capitals at the top left: "Louvre — Beyond the Frame".
- **One line underneath:** "Learn it online. Protect it in the game. The painting remembers."
- **Small corner badge:** a cropped game frame (the humidity alarm in Room 711), so judges see at once that a playable game is included.
- **Do not include** the Louvre logo, any official branding, or AI imagery presented as photography. Make clear it is a student project and not affiliated with the museum.

## 60-second trailer storyboard

All shots are recorded from the real build (videos 01–10). Nothing is staged in an editor, apart from cuts and captions.

| Time | Shot (source) | Caption |
|---|---|---|
| 0–6 s | Website doors opening on scroll (01) | Learn |
| 6–12 s | Cana conservation note, canvas detail (01) | Canvas moves when the air gets damp |
| 12–20 s | Game: humidity alarm in Room 711, choose *Limit entry* (02) | Decide |
| 20–26 s | Informed vs uninformed, side by side: same outcome, different bonus (03) | Not knowing is never punished |
| 26–34 s | Suspect case file, then the chase in the galleries (04, 05) | Investigate |
| 34–40 s | "Temporarily removed" notice where the painting hung, then the painting back on the wall (06) | Recover |
| 40–46 s | Forgery Hunt overlay sliding from 0 to 100 % (07) | Look closer |
| 46–52 s | Night Shift cryptex opening: PYRAMID (08) | Solve |
| 52–60 s | Living Canvas slider on the Cana, then the title card with the URL (10) | The painting remembers |

Music: the website's own ambience. No licensed tracks.
