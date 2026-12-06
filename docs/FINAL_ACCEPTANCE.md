# Final release acceptance — InnovArt 2027

Baseline: 339d7fd, Actions #22 passed unit tests, TypeScript/production build and six website browser tests. This is not a full game browser run. New integration tests cover witness/camera evidence, pursuit reward idempotence, recovery location and clues, and reset. Results must be checked against the new commit.

## Manual acceptance matrix (not yet executed)
- Day Shift: fresh profile, discover Cana, launch, collect three evidence checks, choose safe response, see report, return to Living Canvas; repeat with a harmful choice in separate profile. Check condition, access, timer and score.
- Detective: record witness and camera evidence, catch suspect, verify one reward; intentionally miss heist, navigate to target, gather recovery clues, reject wrong lead, recover object; verify report. No claim of animated physical retrieval.
- Forgery: open three suspects, overlay at 0/50/100%, mark genuine and locate flaw, reopen scan and verify no duplicate penalty, practice reset and daily result.
- Night Shift: progress through all seals, inspect clues, solve finale; check timeout and restart.
- Tour and Classic: navigate galleries, stairs, map, inspect artworks, check lateral movement and patrol reports.
- Devices: Windows Chrome, Firefox, iPhone Safari portrait/landscape, Android Chrome if available. Test audio audibly, touch overlaps, resizing, camera clipping, frame rate on actual hardware and reduced motion. Record device/browser/version and screenshots.
- Accessibility: keyboard navigation, readable labels, focus, contrast, zoom and reduced motion. Record unresolved failures.

## Evidence and submission gate
Run npm ci, npm test, npm run build and npx playwright test --workers=1. Save exact commit, logs, screenshots and gameplay recordings. Do not report unexecuted tests as passes. Collect 10–20 voluntary adult pilot participants using LEARNING_STUDY_PROTOCOL.md; report real aggregate results only. Rehearse INNOVART_PRESENTATION.md. Verify official rules, AI/asset eligibility, deadline and presentation registration with organizer. Submit only when critical issues are resolved; retain backup demo video. No submission or registration has been performed by this checklist.
