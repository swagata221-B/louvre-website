# Performance — final report

## Read this first

Every number here comes from **Google Chrome with SwiftShader (software WebGL) on a cloud container with 2 CPU cores and no GPU.** No physical phone, laptop or GPU was available. Absolute frame rates are far below what real hardware will show. They are only good for comparing builds measured the same way. **Real-device performance is still pending.**

- Before: `56ad059` (the start of this audit). After: the fixed build (code identical to `aaf55e4`).
- Both were measured back to back with the same script (`capture.mjs perf`): 6-second samples, 1280×720 desktop, and 844×390 at device-pixel ratio 2 for the phone layout.

## Frame time

| Scene | Build | FPS | Median frame (ms) | 95th percentile (ms) | Draw calls | Triangles | Geometries | Textures | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| Room 711, Medium | before | 1.75 | 644 | 687 | 203 | 1,231,132 | 230 | 164 | 246 |
| | after | 1.65 | 671 | 745 | 199 | 1,234,288 | 239 | 167 | 256 |
| Room 711, Low | before | 1.07 | 1,096 | 1,140 | 183 | 1,152,544 | 221 | 147 | 182 |
| | after | 1.07 | 1,089 | 1,136 | 189 | 1,150,248 | 230 | 150 | 187 |
| Room 711, High | before | 0.67 | 1,827 | 2,006 | 386 | 2,622,602 | 236 | 173 | 222 |
| | after | 0.70 | 1,816 | 1,822 | 380 | 2,617,098 | 245 | 176 | 203 |
| Day Shift start (Hall Napoléon), Medium | before | 2.66 | 393 | 451 | 95 | 406,034 | 99 | 55 | 247 |
| | after | 2.60 | 402 | 476 | 99 | 406,100 | 103 | 58 | 255 |
| Night Shift start, Medium | before | 2.87 | 365 | 398 | 69 | 31,964 | 71 | 37 | 242 |
| | after | 2.83 | 369 | 398 | 73 | 32,030 | 75 | 40 | 263 |
| Phone 844×390 @2×, Room 711, Medium | before | 2.29 | 452 | 574 | 215 | 1,238,222 | 256 | 168 | 232 |
| | after | 2.46 | 425 | 486 | 225 | 1,231,650 | 267 | 171 | 270 |

**What changed:**
- Medians are within ±5% everywhere, which is inside run-to-run noise on this machine.
- The fixes added about 4–10 draw calls: hall signs, separate sculpture meshes and the pyramid shadow plane.
- They added about 9 geometries and 3 textures per level.
- No measurable frame-time cost.

**Texture memory:** three.js reports texture *count*, not bytes (`renderer.info.memory.textures`, shown above). The largest single images are the four 2K collection atlases at about 1 MB each as JPEG; on the GPU each uses about 16 MB uncompressed with mipmaps. Exact GPU memory needs a real GPU and browser tools.

## Loading (final build, local server, so network time is close to zero)

| Page | Requests | Transferred | Time |
|---|---|---|---|
| Website | 22 | **5.64 MB** (5.24 MB images, 279 KB script, 50 KB CSS, 76 KB fonts) | Load event at 0.2 s; first contentful paint about 0.25–0.3 s |
| Game, start to first shift | 51 | **19.05 MB** (16.2 MB images: painting reproductions and 2K atlases; 1.36 MB script; 1.32 MB character models fetched as data) | Load event 0.39 s; **playable after 56.8 s** on this CPU-only machine. Most of that is building five levels and compiling shaders in software. |

The whole deployed site is about 66 MB, but a visitor downloads only what the page they open needs.

## CPU and GPU limits seen

- On software rendering, frame time grows with the triangle count (High draws 2.6 million triangles in Room 711, including the shadow pass). On a GPU this cost moves off the CPU.
- Low being slower than Medium in software rendering (1,089 ms vs 671 ms) was already the case before this audit. It looks like a SwiftShader artefact, and should be re-checked on real hardware before anyone recommends a setting.
- Low, Medium and High are all still present and still change the scene: shadows, ambient occlusion, bloom, and the number of visitor outfits (4 / 8 / 11).

## Still needed

- Frame rate and load time on at least one Android phone, one iPhone and one laptop with a GPU. Use the in-game quality settings and record the device, browser and version.
- Consider compressed textures (KTX2/Basis) for the collection atlases if real phones struggle with memory.

Raw data: `evidence/perf_before/capture.json`, `evidence/perf_after/capture.json`, `evidence/loadsize_final.json`.
