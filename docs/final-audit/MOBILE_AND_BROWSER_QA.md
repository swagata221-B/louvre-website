# Mobile and browser QA

**What was available:** Google Chrome (stable, through Playwright) with SwiftShader software WebGL, in a Linux container with no GPU.

**What was not:** Firefox and WebKit. The Playwright Firefox download was blocked by the sandbox network, so neither could be installed. Edge, Safari, physical iPhones and Android phones were not available either.

**Every "mobile" result below is Chrome device emulation** (iPhone user agent, touch events, device pixel ratio 1.5–2). It is not a test on a real device.

## Matrix

| Target | Status | Notes |
|---|---|---|
| Chrome desktop 1920×1080 | **Tested** | Website: no overflow, no console errors or failed requests. |
| Chrome desktop 1366×768 | **Tested** | Website and all game modes; all QA scripts ran at this size. |
| Chrome desktop 1280×720 | **Tested** | All 20 browser tests (Playwright default) and the website tour video. |
| 390×844 portrait (emulated) | **Tested** | Website: no overflow, header with Living Canvas fits. Forgery Hunt: full case played; markers stay on the painting after rotating to landscape (0.2, 0.3 → 0.2, 0.3). |
| 844×390 landscape (emulated) | **Tested** | Game HUD: alerts, minimap, radio and thumb buttons do not overlap. Movement by touch drag (15.7 m in 4.5 s, real touch events). Website: no overflow. |
| Microsoft Edge | **Not tested** | Same Chromium engine as Chrome; expected to match, but not verified. |
| Firefox | **Not tested** | Installation blocked here. |
| Safari (macOS) | **Not tested** | Not available. |
| iPhone Safari | **Not tested (physical device needed)** | Test the game's WebGL memory use and audio unlock especially. |
| Android Chrome | **Not tested (physical device needed)** | — |

## Checks in emulation

| Check | Result |
|---|---|
| Touch controls | The left-thumb drag moves the guard; mouse drags are ignored there by design. The Sprint, Jump, Map, View and CCTV buttons work. |
| Audio activation | The website needs an explicit tap on *Enable sound* (correct under autoplay rules); output measured afterwards. The game starts audio on the first tap. |
| Text readability | Website body text 16–18 px. Game HUD text 12–16 px with outlines. On a landscape phone the smallest hint lines are about 10 px (in REMAINING_LIMITATIONS). |
| Button size | Game thumb buttons are 54 px (44 px for the small ones) in landscape. Website button sizes were not measured individually. |
| Horizontal overflow | None on the website at 390, 844, 1366 or 1920 px. |
| HUD overlap | Fixed this pass: the E prompt over alerts, the chase line over the radio, and alerts over camera-feed controls. Checked in screenshots. |
| Memory (JS heap) | About 255–270 MB while playing in emulation (from `performance.memory`). GPU memory not measurable here. |
| Frame rate | About 2.5 fps at 844×390 @2× in software rendering. Not meaningful for real phones. |
| Loading | 19 MB for the game; 57 s to playable on CPU-only rendering. Real devices are pending. |
| Crashes and WebGL | No crashes or WebGL context losses in any run (more than 40 game sessions across the QA scripts, videos and browser tests). |

## What to test on real devices before the presentation

1. iPhone (Safari) and an Android phone (Chrome), portrait and landscape:
   - load the game on Low;
   - play the humidity alarm;
   - open the map;
   - return to the website.
2. Record device, OS and browser version, time to playable, and how smooth it feels (or a frame-rate figure from the browser's developer tools).
3. Check that sound plays after the first tap on each phone.
