# Website visual QA — Louvre — Beyond the Frame

Final build (code at `aaf55e4` and later). Tested with Chrome/SwiftShader through Playwright at 1920×1080, 1366×768, 390×844 and 844×390. Screenshots are in `screenshots/website/`. Script: `raw/web_audit.mjs`. Results: `raw/web_audit_final.json`.

## Section by section

| # | Section | Present | Notes |
|---|---|---|---|
| 1 | Cinematic entrance (title over the courtyard) | Yes | Real photograph (CC BY-SA, credited). Title readable at every size tested. |
| 2 | Exterior approach / pyramid | Yes | AI reconstruction, labelled "Cinematic reconstruction · AI-generated image" in the lower right. |
| 3 | Hall Napoléon | Yes | Labelled AI image. |
| 4 | Architectural transitions (doors open with the scroll) | Yes | The existing browser test checks the doors open forwards and close again when scrolling back. |
| 5 | Connecting corridor | Yes | Covered by "new cinematic corridor and Salle des États appear and reverse". |
| 6 | Grande Galerie | Yes | Labelled AI image ("The gallery is nearly empty. Take your time."). |
| 7 | Salle des États | Yes | Labelled AI image. The image puts the Mona Lisa in a side niche rather than facing the Cana; acceptable for a labelled reconstruction, but a curator might notice. |
| 8 | Mona Lisa exhibition | Yes | Public-domain reproduction at the correct proportions (77 × 53 cm portrait). Seven details; the zoom inspector works. |
| 9 | Wedding Feast at Cana | Yes | Public-domain reproduction. The conservation detail "A huge canvas under tension" is the one the game uses. |
| 10 | Conservation lab ("The painting remembers") | Yes | Light, humidity and visitor sliders; labelled as an illustrative model. |
| 11 | Timeline ("Five centuries in one room") | Yes | Each entry links to a Louvre source. |
| 12 | Museum guide | Yes | Answers come from sourced notes; tested with "Who stole the Mona Lisa?" (Peruggia). |
| 13 | Quiz ("Test your eye") | Yes | Feedback appears straight away. It shares questions with the study (see the protocol report). |
| 14 | Living Canvas | Yes | **Now in the header** as well as the chapter menu and the collection intro. |
| 15 | Learning assessment | Yes | Consent gate, pre-test, the stricter post-test gate, export and delete. |
| 16 | Become the Guardian (invitation to play) | Yes | Links to `/play/`. |

## Checks

| Check | Result |
|---|---|
| Horizontal overflow | **None** at any of the four viewports, in every section. |
| Broken in-page links | **None.** Every `#anchor` link has a matching element. 3 external links; 1 internal link to `/play/`. |
| Console errors and failed requests | **None** at all viewports. |
| Loading | Load event 0.1–0.2 s and first contentful paint 0.24–0.31 s on a local server. 22 requests, 5.6 MB, mostly the cinematic images (0.4–0.9 MB WebP each). |
| Backward scrolling | Covered by two browser tests (doors and corridor reverse). Also seen in the website tour video. |
| Scroll smoothness | Smooth in real time in the tour video. The software renderer is slow for the game but handles the website's image layers easily. |
| Image quality and proportions | Paintings are shown at their real aspect ratios. The cinematic images are 1920 px wide WebP, with 960 px and 9:16 variants for phones. |
| Website and game kept separate | Browser test "the website never loads the game" passes. The website uses photographic and AI-generated images, never the game's 3D renderer. |

## Sound

**Earlier report:** "sound is not audible".

**What was measured:**
- After pressing *Enable sound*, the website's ambience produced a real signal (RMS ≈ 0.049, peak ≈ 0.12) in both the desktop and phone layouts. The audio engine was working.
- But 95% of that energy was below 300 Hz: four sine tones at 130–330 Hz. Phone and laptop speakers reproduce little or nothing down there. That is the likely reason for "not audible".

**Fix:**
- Added an upper octave (392, 523 and 659 Hz, triangle waves), lowered the root note and opened the filter.
- Energy between 300 Hz and 4 kHz went from **5.1% to 33.9%**, at about the same overall level (RMS 0.043).
- Interaction chimes (discovering a detail) use their own context and play on events.

**Not verified:** nobody has listened on real speakers in this audit. Please check on your laptop and phone, and turn the volume up first.

## Living Canvas visibility

**Before:** reachable from the chapter menu (item 08) and one text link in the collection intro, but not from the header.

**After:** a *Living Canvas* link in the header next to Exhibition and Guide, protected by a browser test. On phones the header still fits without overflow at 390 px.

**Clarity:** the section heading "What happened to the painting?" and the line "The condition and visitor access scores reflect your decisions in the game" explain the purpose. The comparison slider and decision history show the result.

## Remaining visual notes

- The cinematic images are AI reconstructions. Some details (the Mona Lisa's position, the ceilings) are not architecturally exact. They are labelled; keep it that way.
- The website is image-heavy (5.6 MB). Fine on Wi-Fi; on mobile data the first images take a moment. The 960 px variants are already used on small screens.
