# Devpost submission draft

Edit freely: it should sound like you. Replace anything in [brackets]. Nothing has been submitted.

**Project title:** Louvre — Beyond the Frame / Louvre Guardian

**Tagline (under 60 characters):** Learn a painting, then protect it. It remembers.

**Presentation abstract (one paragraph, for the registration form):**
Louvre — Beyond the Frame is a scroll-driven website about two paintings in the Louvre's Salle des États, the Mona Lisa and Veronese's Wedding Feast at Cana. Louvre Guardian is a browser game in which you work a security shift in the same rooms. What you read on the website matters in the game. A humidity alarm goes off beside the Cana, and a visitor who learned that canvas moves with humidity can make an informed call. Every decision changes a simulated condition score that shows up back on the website, in a section called Living Canvas, on the painting itself. We also built an optional pre/post learning assessment to test whether this changes what people know.

## Inspiration

Most virtual museum tours stop at looking. You see the painting, read a caption and move on. We wanted to know whether a visitor could take something learned on a museum page and use it when it counts: deciding what to do when a humidity alarm sounds beside a ten-metre canvas in a crowded room. Conservators make that kind of trade-off every day. Visitors almost never see it.

## What it does

- **The website** walks from the Louvre's courtyard into the Salle des États as you scroll. It uses AI-generated reconstructions for the architecture (labelled on screen) and genuine public-domain reproductions of the paintings. You can zoom into details of both paintings, follow five centuries of their history, ask a museum guide that answers only from sourced notes, and try a short quiz.
- **The game** is a separate 3D security simulation:
  - **Day Shift.** Handle live incidents, starting with the humidity alarm. Collect optional evidence (sensor history, the doorway, gallery staff) and choose a response. Then track down Le Caméléon's accomplices: ask staff about the hat, check the cameras for the tube, and chase the real one through the galleries. If the theft happens, the work vanishes from its frame or plinth, and you have to find out where it went.
  - **Night Shift.** A mystery across seven galleries, ending with a cryptex and a choice.
  - **Forgery Hunt.** A daily case: three paintings, one copy with a single mistake, compared side by side or with an overlay.
  - **Virtual Tour.** The whole floor plan, with artwork pages linked to the Louvre's collection records.
- **Living Canvas** closes the loop:
  - A correct decision keeps the Cana stable.
  - Hanging plastic sheeting over it traps moisture and lowers its simulated condition.
  - Closing the room keeps it safe but turns visitors away.
  - The website shows the result on the painting, with a before-and-after slider and your decision history.
  - An uninformed player who chooses well gets the same physical outcome; knowing earns only a bonus. We do not punish people for skipping the reading.
- **Learning assessment (optional, adults only).** Six questions before exploring and the same six after finishing the mission. The post-test unlocks only once the humidity incident is finished. Results stay in the browser until the participant exports an anonymous CSV.

## How we built it

- React 19, TypeScript and Vite build two separate pages. The website never loads the game code; a browser test checks this.
- The game uses three.js r181: rooms generated from a floor plan of the Louvre's galleries, a fixed-timestep simulation, Low/Medium/High graphics, and procedural textures and lighting moods.
- Characters are CC0 models by Quaternius. We retargeted 15 animations onto them with our own tool, blended walk, jog and sprint by speed, and drew the crowd as GPU-skinned instanced meshes.
- Zustand stores, with shared browser storage linking the website and game. No server is needed.
- All sound is generated live with Web Audio.
- 95 unit tests (Vitest) and 21 browser tests (Playwright) cover the website, the four game modes and regressions. A GitHub Actions workflow deploys to GitHub Pages; a second one runs every browser suite on each push.

## Challenges we ran into

- **Keeping the website cinematic and the game playable in the same browser,** without one dragging the other down. We split them into two entry points with separate bundles.
- **Making consequences fair.** Our first instinct was to penalise uninformed players. We dropped it: the painting responds to what you do, not to what you read.
- **Making detective clues require thought.** In an early version the witness simply said who it was. Now each clue rules out only one look-alike.
- **Testing a 3D game honestly** on machines without a GPU. Our recordings use a frame-stepped clock so motion runs at true speed, and we label every performance number as software-rendered.

## Accomplishments that we're proud of

- The loop works end to end: learn on the website, decide in the game, see the painting change back on the website.
- A whole museum floor plan you can walk, with real collection links.
- Accessibility and honesty details: labelled AI images, simulations described as simulations, and the study's limits printed on its own result screen.

## What we learned

- The hard part of educational games is not the content. It is making sure the knowledge changes a decision, while not knowing is never a punishment.
- Every simulated number needs a disclaimer near it, or people will read it as real data.
- Automated browser tests caught real bugs a demo never would. One example: a Night Shift ending that could not be reached.

## What's next for Louvre — Beyond the Frame

- Run the pilot study with [10–20] adult volunteers and publish the anonymised summary.
- Test on real phones and laptops and tune the Low setting.
- More paintings, each with one conservation idea that matters in the game.
- Work with a conservator to check the simulation's wording.

## Built with

TypeScript · React · Vite · three.js · Zustand · Web Audio API · Vitest · Playwright · GitHub Actions · GitHub Pages · glTF-Transform / meshoptimizer

## Links

- Website: https://swagata221-b.github.io/louvre-website/
- Game: https://swagata221-b.github.io/louvre-website/play/
- Living Canvas: https://swagata221-b.github.io/louvre-website/#living-canvas
- Code: https://github.com/swagata221-B/louvre-website
- Demo video: [upload the recorded walkthrough]

## Acknowledgements

- Painting reproductions: public domain via Wikimedia Commons (Yorck Project, C2RMF, Web Gallery of Art).
- Louvre photographs: Benh LIEU SONG (CC BY-SA 3.0 / 4.0).
- Characters and animation: Quaternius (CC0).
- Facts are sourced to the Louvre's own pages, linked in the project.
- This is a fan-made educational project, not affiliated with the Musée du Louvre.

## AI usage

See ASSET_LICENSES_AND_AI_DISCLOSURE.md. Paste its disclosure paragraph here.

## Educational impact methodology

See EDUCATIONAL_IMPACT_PROTOCOL.md. Summary: single-group pre/post with six questions, adult volunteers, anonymous codes, fresh browser profile per person, post-test gated on a finished mission, descriptive statistics only. [Results: insert only if collected.]
