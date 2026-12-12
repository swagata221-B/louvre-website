# Final study and demonstration materials

## Study
Give adult volunteers a fresh browser profile and the assessment link. Ask them not to use the practice quiz before enrolment. Complete the pre-test, explore the exhibition, finish the conservation mission, return for the post-test and voluntarily export CSV. Keep exports private and outside Git. Run `python scripts/analyze-study.py /path/to/private/csv-folder`. The script rejects incomplete records and conflicting duplicate codes, deduplicates identical records, computes paired mean change in percentage points and counts improvements. No real data collected yet. Record recruitment and withdrawal counts separately.

## Devpost draft
**Louvre — Beyond the Frame | Louvre Guardian**

A virtual museum where visitors learn about a painting, take responsibility for it in a security simulation, and return to see what their decisions changed.

We built a scroll-driven exhibition and a separate playable museum with conservation, forgery and detective challenges. Learning about the Cana's canvas unlocks a useful field note in the game. Decisions affect simulated condition and visitor access, which remain visible in Living Canvas. The optional paired assessment is designed to measure short-term learning; results will be reported only after real participants complete it.

React, TypeScript, Three.js, Vite, Web Audio, Zustand and local browser storage. No official Louvre affiliation. Public-domain artwork reproductions, documented third-party character assets and disclosed AI-assisted architectural reconstructions and development. Conservation and forensic mechanics are illustrative simulations.

## Trailer edit plan (45 seconds)
0–5s exterior and title; 5–12s gallery entrance and Cana close-up; 12–22s humidity alarm and evidence checks; 22–29s forgery comparison and pursuit; 29–38s return to Living Canvas and condition comparison; 38–45s title, project link and disclosure. Record real footage, no fabricated gameplay or test results. Use original or licensed audio.

## Thumbnail layout
16:9, dark navy and muted gold. Left: actual cinematic exhibition screenshot. Right: actual Room 711 gameplay screenshot with guard visible. Central title: LOUVRE / BEYOND THE FRAME. Small subtitle: Learn the art. Protect it. No official Louvre logo or false endorsement. Export 1280×720.

## Verification
Current status: see `docs/final-audit/FINAL_RELEASE_VERIFICATION.md` (7 December 2026). The earlier note about run 47775861912 (20 of 21, opening test timed out) is superseded: the opening tests' time budget was fixed in `23c9ba0`, and the release commit's runs are listed there. High quality still downloads the 2K atlases first and the 4K ones after play starts; the eventual total on High is higher (36.2 MB against 31.9 MB before). No physical-device measurements are claimed.
