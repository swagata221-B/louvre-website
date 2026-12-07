# Final project audit — Louvre Guardian / Louvre — Beyond the Frame

**Repository:** github.com/swagata221-B/louvre-website. The separate `swagata221-B/museum` repository was not touched.

**Audit baseline:** `56ad059`. **Code at the end of the audit:** `74b62b1`. A docs-only commit that adds these reports follows it (see the last section).

**All commits were authored as Swagata Mallick** <swagata.mallick.2020@gmail.com>, with no co-author lines. They are normal fast-forward pushes: no force-push and no history rewrite.

## Commits in this audit

| SHA | What it fixes |
|---|---|
| `964d757` | Forgery Hunt: a repeated wrong "genuine" verdict counted twice; flaws were too obvious; the simulated tools are now labelled as teaching tools |
| `dcf7fd6` | Website: Living Canvas link in the header; audible ambience; the AI label is readable by screen readers; the post-test gate requires a finished mission |
| `d1052e7` | Game: Night Shift finale soft-lock; the stolen work now visibly disappears; suspects have two traits; HUD stacking at the bottom; the Hall Napoléon has more in it; torch whiteout reduced |
| `d6d7046` | 5 regression browser tests, a separate full gameplay QA workflow, and the study aggregation tool |
| `c08701a` | Accessibility (chapter button labels match their text; zoom allowed) and the ambience moved into the band small speakers can play |
| `aaf55e4` | Study aggregation tool; asset manifest clean-up (an unused model marked superseded) |
| `33e855f` | The game screen is a main landmark; the camera feed no longer shows the inside of its housing; alerts no longer cover the feed's buttons |
| `74b62b1` | Night Shift finale button says "Continue" until the thief is actually in front of you |

21 files changed, +452 / −61 lines, between `56ad059` and `74b62b1`. The full list is in BUGS_FOUND_AND_FIXED.md.

## Test results

| Suite | Local (Chrome, software rendering) | GitHub Actions |
|---|---|---|
| TypeScript (`tsc --noEmit`) | pass | part of the build |
| Unit tests (Vitest) | **92 / 92**, 17 files | pass |
| Website browser tests (deploy gate) | pass | pass |
| All browser tests, 20 (full QA) | targeted re-runs on the final code: Night Shift regression ✓, both cinematic-opening tests ✓ | **20 / 20 on `74b62b1`** (run 47757815651). Also 20 / 20 on `d6d7046`. |
| Deploy to GitHub Pages | — | **success on `74b62b1`** (run 47757815580) |

**A red run on the way:** the Full QA run for `33e855f` failed one test. "The game opening plays forward and back…" ran out of its 240 s budget during the "Take control" click. The runner was about a third slower than usual that time: 21.6 min in total, against 16.1 min for the previous run. The same test passed locally on the final code (2 tests in 2.0 min) and in the green run on `74b62b1`. A re-run of the red job was cancelled automatically when `74b62b1` superseded it. The test was not changed. If it fails again on a slow runner, its time budget is the place to look, not the game.

**Local runs on the full suite:** these were not completed. While the evidence videos were recording, the two jobs shared 2 CPU cores and the run hit its time limit. GitHub's runs are the record.

The scripted gameplay QA is summarised in COMPLETE_GAMEPLAY_QA.md.

## Deploy gate

`deploy.yml` is unchanged. It still runs the unit tests and the website browser tests before every deployment. `full-qa.yml` is new and runs everything (all 20 browser tests, including the game). It runs:

- on every push and pull request;
- every night at 03:17 UTC.

It reports separately and does not block deployment. A game test failure shows as a red run but does not take the live site down. No test was skipped, deleted or loosened to make a run pass.

## Live site

- Website: https://swagata221-b.github.io/louvre-website/
- Game: https://swagata221-b.github.io/louvre-website/play/

## Evidence in this package

- `reports/`: the 16 audit reports and this one.
- `evidence/`:
  - screenshots and raw JSON from every QA script (day, heist, daily, night, visual, a11y, web, perf);
  - logs.
- `scripts/`: the QA harness, so every run can be repeated.
- The 10 videos are sent separately.
