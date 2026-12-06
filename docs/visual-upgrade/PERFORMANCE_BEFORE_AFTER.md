# Performance before and after

## Read this first: these are software-rendering numbers

Every figure below was measured in **Google Chrome with SwiftShader (software WebGL) on a cloud machine with 2 CPU cores, 7 GB RAM and no GPU**. No real-hardware (GPU) measurement was possible in this environment. Absolute frame rates are therefore far below what any phone or laptop with a GPU will show, and should not be quoted as game performance. They are useful only for comparing the two builds under identical conditions.

Both builds were measured back to back on an otherwise idle machine, same script (`capture.mjs perf`), same positions, 6 seconds of sampling each, 1280×720 (mobile: 844×390 at device-pixel ratio 2). Draw calls and triangles are from `renderer.info` for one complete frame, including post-processing and shadow passes.

- Before: `c7386a4` · After: the upgrade (same build as the screenshots and videos)

## Results

| Scene | Build | FPS | Median frame (ms) | 95th pct (ms) | Draw calls | Triangles | JS heap (MB) |
|---|---|---|---|---|---|---|---|
| Room 711, Medium | before | 1.38 | 825 | 929 | 173 | 2,835,982 | 235 |
| | after | **1.70** | **630** | **831** | 203 | **1,237,088** | 204 |
| Room 711, Low | before | 0.91 | 1,320 | 1,471 | 218 | 2,854,968 | 208 |
| | after | **1.03** | **1,150** | **1,277** | 176 | **1,152,076** | 198 |
| Room 711, High | before | 0.64 | 1,992 | 2,079 | 410 | 5,695,522 | 195 |
| | after | 0.64 | 1,906 | 2,250 | 402 | **2,623,562** | 224 |
| Day Shift (Hall Napoléon), Medium | before | **2.93** | **344** | **440** | 131 | 492,170 | 236 |
| | after | 2.32 | 457 | 577 | 95 | 406,034 | 233 |
| Night Shift (Hall Napoléon), Medium | before | **3.18** | **323** | **381** | 88 | 36,774 | 242 |
| | after | 2.80 | 374 | 460 | 69 | 31,964 | 236 |
| Phone 844×390 @2×, Room 711, Medium | before | 1.56 | 733 | 848 | 292 | 2,872,048 | 205 |
| | after | **2.16** | **483** | **603** | 219 | **1,238,282** | 250 |

## What this means

- **Crowded Salle des États: faster.** The old procedural visitors cost about 2.8 million triangles in Room 711. The new skinned crowd draws one instanced mesh per outfit and skips visitors outside the view radius, so the room renders less than half the triangles and the median frame is 13–34% shorter on Low, Medium and the phone layout. High is level at the median (its 95th percentile is about 8% worse).
- **Day Shift and Night Shift halls: slower.** These scenes had few people, so the triangle saving is small, while every skinned character now runs a real animation mixer. In software rendering the median frame got 33% (Day Shift) and 16% (Night Shift) longer. On real GPUs skinning runs on the graphics card and this cost should mostly disappear, but that has **not** been measured.
- **Low quality is slower than Medium in both builds** under SwiftShader. This existed before the upgrade and comes from how the software renderer handles the Low settings; it is not expected on GPU hardware and was not changed here.
- **Download:** the game script grew from 460.5 KB to 553.0 KB (149.1 → 177.8 KB gzip), and 1.6 MB of character models are fetched once when the game loads. The whole deployed site grew from 64 MB to 66 MB.
- **Graphics settings:** Low, Medium and High are all still present and still change the scene (shadows, ambient occlusion and bloom as before; the number of visitor outfits loaded is 4, 8 or 11).

Raw data: `perf_before/capture.json`, `perf_after/capture.json`.

## Still needed

A measurement on at least one real phone and one laptop with a GPU, using the in-game Low/Medium/High settings, before quoting frame rates publicly.
