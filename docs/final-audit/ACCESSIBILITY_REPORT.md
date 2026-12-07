# Accessibility report

Tools: axe-core 4 (automated), plus scripted keyboard, reduced-motion and zoom checks in Chrome. Script: `scripts/a11y.mjs`. Results: `evidence/a11y_final/a11y.json` (website), `evidence/a11y_v2/a11y.json` (final re-scan including the game HUD and pause panel).

**Not done:** a session with a real screen-reader user, or a manual NVDA/VoiceOver walkthrough. Treat everything below as automated checks plus code review.

## Automated scan (axe-core)

| Page | Before this audit | After |
|---|---|---|
| Website, top | 1 serious: label-content-name-mismatch on the film chapter buttons | **No violations** |
| Website, after scrolling every section | the same 1 serious | **No violations** |
| Game start screen | 1 moderate: meta-viewport (zoom disabled) | **No violations** |
| Game HUD during the first shift | landmark-one-main, page-has-heading-one, region ×7 (moderate) | **No violations** (re-scanned on the final build, `33e855f` and later) |
| Game pause panel | the same, region ×14 | **No violations** (re-scanned) |

## Fixed in this audit

1. **Chapter buttons** had an `aria-label` ("Chapter I: Arrival") that did not contain their visible text ("I Arrival"). Voice-control users say what they see. Now the visible text plus a hidden "Chapter" prefix forms the name.
2. **Climate decision buttons** in the game had accessible names that differed from their visible text (WCAG 2.5.3). They now use the visible text.
3. **AI disclosure** ("Cinematic reconstruction · AI-generated image") was `aria-hidden`, so screen readers never announced it. Now it is read out.
4. **Pinch zoom** was disabled on the game page. It is now allowed. The play surface keeps `touch-action: none`, so the movement stick and camera drag are unaffected.
5. **Game landmarks:** a `<main>` landmark and a hidden `<h1>`.
6. **Finale panel:** the Night Shift finale's lines are now in the panel with a focused **Continue** button, so keyboard users can progress. Before, nobody could.

## Keyboard

| Area | Result |
|---|---|
| Website header | Tab order: brand → Chapters → Exhibition → Guide → **Living Canvas** → Enable sound → Play → Skip to exhibition → film chapters. Every stop showed a visible focus outline. |
| Game start screen | Start playing → guard name → Choose another game mode. Visible focus on each. |
| In game | W/A/S/D or arrows to move, Shift to sprint, C to walk, Space to jump, E to interact, M for the map, Tab for the security console, Esc to pause, V for first person, F for the torch, U for the UV lamp. Panels have close buttons and Esc. |

## Reduced motion

With `prefers-reduced-motion: reduce`, the website shows **no CSS animations** (0 animated elements found). The case-report reveal and chase bar animations in the game also turn off.

## Zoom and text

- At a 200%-zoom equivalent (683×384 CSS px), the website has **no horizontal overflow**.
- Body text is 16–18 px on the website. The game HUD uses 12–16 px text with a dark outline, so it reads over bright scenes. The smallest lines (helper hints, "Tap or Space · continue") are about 10–11 px and may be hard for some players.

## Colour contrast

- axe found no contrast violations on the website.
- In the game, the bottom HUD is outlined white or gold text over the 3D scene. Automated contrast tools cannot judge text over a moving image. The dark outline (three stacked text shadows) keeps it legible in every screenshot taken, including the bright Daru staircase and the dark finale.

## Still open

- A manual screen-reader pass (NVDA on Windows, VoiceOver on iPhone).
- The 3D world itself is not accessible to blind players. The website, reports and Living Canvas are.
- Some game text is small on phones in landscape.
