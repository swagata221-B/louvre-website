# Final judging scorecard (simulated)

**This is our own estimate, not a prediction.** InnovArt 2027 publishes four criteria (Impact, Creativity and innovation, Execution, Presentation) and **no weights**. We assume equal weights of 25 points each. No winning probability is given or implied.

## Five judge perspectives

### 1. Artistic and creative judge
- **Stands out:**
  - The website's scroll-driven entrance and the restraint of the palette.
  - Authentic paintings at true proportions.
  - The idea that a painting "remembers" your decisions, shown on the image itself.
- **Weak:**
  - The game's characters are stylised low-poly figures, a long way from the cinematic website.
  - Some galleries are plain.
  - AI reconstructions are labelled, but some judges dislike AI imagery in an arts competition.
- **Likely questions:** "Why AI images of the Louvre?" "What is the artistic statement?"
- **Would convince them:** the Living Canvas before-and-after on the Cana, presented as the point of the work, not a feature.
- **Verdict:** shortlist-worthy for creativity; less so on visual polish in the game.

### 2. Technical judge
- **Stands out:**
  - Two separate apps sharing state without a server.
  - A whole multi-level museum generated from a floor plan.
  - Retargeted CC0 animation and a GPU-skinned crowd.
  - 92 unit tests and 20 browser tests, with a full gameplay QA workflow that **passed on GitHub's runner for the final code, `74b62b1`**.
- **Weak:**
  - No real-hardware performance numbers.
  - The game downloads 19 MB and took about a minute to become playable on a CPU-only machine.
  - A soft-lock in the Night Shift survived until this audit (now fixed and tested).
- **Likely questions:** "What frame rate on a phone?" "How do you test a 3D game?" "Why no backend?"
- **Would convince them:** the green Actions run, a live demo that does not stutter on the presentation laptop, and one honest phone measurement.
- **Verdict:** strong.

### 3. Innovation judge
- **Stands out:**
  - The learn → decide → see-the-consequence loop across a website and a game.
  - The rule that not knowing is never punished (it only costs a bonus).
  - Detective clues that each rule out one look-alike.
- **Weak:**
  - "Virtual Louvre" is a crowded idea, and a 3D gallery with an AI docent won in 2026.
  - The innovation needs explaining in the first minute or it gets missed.
- **Likely questions:** "How is this different from GOART or Google Arts & Culture?"
- **Would convince them:** a 30-second side-by-side of an informed and an uninformed player (video 03), then Living Canvas.
- **Verdict:** shortlist-worthy if the loop is shown early.

### 4. Educational impact judge
- **Stands out:**
  - A sound conservation idea (stabilise the climate instead of wrapping the canvas) made into a decision.
  - Sourced facts.
  - An ethical, anonymous, adult-only assessment with consent, deletion and a finished-mission gate.
- **Weak:**
  - **No participant data yet.**
  - Six questions, one of which mirrors a game button.
  - Quiz contamination risk.
  - No control group.
- **Likely questions:** "What did people learn?" "How do you know it's the game and not the quiz?"
- **Would convince them:** even a small honest pilot (10–20 people) with the limits stated.
- **Verdict:** currently the weakest criterion. Real data would raise it more than any new feature.

### 5. Product and presentation judge
- **Stands out:**
  - Works in a browser from one link.
  - Clear honesty about simulation, AI and affiliation.
  - A tidy, quieter HUD.
- **Weak:**
  - Four game modes may be too many to show in 7 minutes.
  - The demo depends on a laptop that can run WebGL.
  - Load time.
- **Likely questions:** "Who is the user?" "Could a museum use this?"
- **Would convince them:** a rehearsed 7-minute path with a backup video and a single clear sentence about who it is for.
- **Verdict:** depends heavily on rehearsal.

## Simulated score (equal weights, assumed)

| Criterion (25 each) | Score | Why |
|---|---|---|
| Impact | 15 | Clear educational purpose and an ethical study design, but no results yet. |
| Creativity and innovation | 20 | The loop and Living Canvas are distinctive; the virtual-museum theme is not. |
| Execution | 20 | Large, working, tested, deployed. Points off for unmeasured device performance, load size and stylised game visuals. |
| Presentation | 16 | Drafts are ready; depends on rehearsal and the demo machine. |
| **Total** | **71 / 100** | |

The earlier InnovArt 2027 audit of this project scored 63/100 (simulated, same assumptions). The gain comes from:
- the end-to-end loop now being tested across four game modes;
- critical bugs fixed;
- a visible theft and recovery;
- a fairer detective mission;
- CI covering gameplay.

**Biggest remaining lever:** collect pilot data (+4 to +6 on Impact), measure on a real phone, and rehearse.
