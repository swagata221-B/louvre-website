# Louvre — Beyond the Frame · Required assets

These are the stills the website still needs to reach the quality of the supplied references. None of them has been generated: Higgsfield needs paid credits, Blender is not available in the build workspace, and Wikimedia downloads are blocked there. Nothing below exists yet; when you supply a file, drop it into `assets-source/cinematic/` with the exact filename and it can be wired in.

## Shared specification (applies to every asset)

- **Style:** photorealistic architectural photography of a Louvre-inspired palace interior or exterior, a *cinematic reconstruction*, not documentation.
- **Grade:** match `02_exterior_approach`, `06_hall_napoleon`, `10_doors_closed` and `19_grand_gallery`: cool blue-hour exterior (sky about 6500–8000 K), warm amber interiors (about 2700–3000 K), deep but not crushed shadows, gentle highlight roll-off, no teal-orange exaggeration.
- **Camera:** eye height 1.65 m unless stated, verticals kept vertical (shift-lens look), horizon level.
- **Delivery:** PNG or lossless WebP, **2560 × 1440 minimum** (3840 × 2160 preferred), 16:9, sRGB, no text, logos, signage, watermarks, people looking at camera, or game HUD.
- **Global negative prompt:** fisheye distortion, warped or bending architecture, changing window or column counts, extra doors, melted ornaments, morphing frames, fake signage, readable text, watermarks, excessive bloom, neon, lens flares, oversaturated gold, plastic-looking marble, cartoon or game-render look, low-poly geometry, AI-hallucinated paintings presented as real artworks, security equipment details.
- **Paintings inside environments:** leave frames blank (flat mid-grey plane) or with indistinct dark canvases; authentic reproductions are composited in code.

---

## Essential

### 1. `14_corridor_wide.png` — Scene 05, corridor between Hall Napoléon and the doors

- **Purpose:** removes the hard cut between the modern hall (06) and the palace doors (10); establishes the walk into the historic wing.
- **Prompt:** Photorealistic cinematic architectural photograph, long palace corridor in a Louvre-inspired wing at night after closing, warm stone walls with gilded pilasters and carved cornices, polished marble floor in cream and grey with dark diamond inlays matching the floor of the door scene, gilt-framed paintings on both walls with indistinct dark canvases, brass picture lights, a few warm wall sconces, faint blue moonlight from tall windows on the left, at the far end of the corridor a pair of dark carved double doors with gilded rosettes inside a gilded frame (the same doors as `10_doors_closed`), symmetrical one-point perspective, camera at 1.65 m in the centre of the corridor, 24 mm, deep focus, quiet and empty, subtle haze in the light.
- **Aspect / resolution:** 16:9, 2560 × 1440 minimum.
- **Lens / angle:** 24 mm, eye level, centred, vanishing point at the doors.
- **Lighting:** warm sconces (2800 K) plus a cool moonlight fill; the doors at the end lit from a sconce on each side, as in `10_doors_closed`.
- **Architectural consistency:** the door design, gilded frame, red-marble pilasters and floor pattern must match `10_doors_closed` exactly, because it is the destination of the dolly.
- **First / last frame:** **first frame of the corridor dolly**; its centre must scale cleanly into the framing of `10_doors_closed` (the doors occupy the middle 30 % of the width here).
- **Negative:** global negative, plus: people, ropes across the corridor, modern exit signs, visible cameras or sensors.

### 2. `15_corridor_mid.png` — Scene 05, second half of the corridor

- **Purpose:** a matched mid-point so the dolly toward the doors is two stills joined by scale, not a single stretched zoom.
- **Prompt:** Same scene as `14_corridor_wide`, identical camera height, lens, lighting and grade, camera moved forward along the corridor's centre line so the double doors now occupy the middle 55 % of the width; same paintings, sconces and floor pattern in the same positions.
- **Aspect / resolution:** 16:9, 2560 × 1440 minimum.
- **Lens / angle:** 24 mm, eye level, centred.
- **First / last frame:** generate with `14_corridor_wide` as the image reference (image-to-image) so nothing drifts; **last frame of the corridor** before the cut to `10_doors_closed`.
- **Negative:** global negative, plus: any change in door design, number of paintings or sconces.

### 3. `10_doors_closed_hd.png` — Scene 06, higher-resolution master of the canonical door frame

- **Purpose:** the door-opening sequence is cut from `10_doors_closed` (1672 × 941). On large screens the dolly through the doorway magnifies it about 4×, so the carving softens. A 3840 × 2160 version of the **same** image is needed.
- **Prompt:** Upscale and re-detail `10_doors_closed` without changing composition: same doors, frame, pilasters, paintings, floor and light; sharpen carved rosettes, wood grain, gilding and marble veins.
- **Aspect / resolution:** 16:9, 3840 × 2160.
- **Consistency:** pixel-aligned with the original (doorway must stay at x 593–1082, y 115–812 when scaled back to 1672 × 941), because the leaves are cut along those lines.
- **Negative:** global negative, plus: any shift in framing, any new ornament.

### 4. `23_salle_des_etats.png` — Scene 07→08, the room of the Mona Lisa and the Cana

- **Purpose:** the bridge between the grand gallery and the two floor-to-ceiling artwork chapters; today the film fades to dark there.
- **Prompt:** Photorealistic cinematic architectural photograph inspired by the Salle des États, a very large rectangular exhibition hall with deep midnight-blue walls, an overhead skylight glass ceiling glowing softly at night, a dark parquet floor, on the far wall one very large gilt-framed canvas about ten metres wide shown as a blank flat grey plane, in the centre of the room a free-standing dark partition wall with a small glass display case at eye height (the case is empty), a curved low barrier of brass posts in front of it, warm picture lighting, the room empty after closing, camera at 1.65 m near the entrance looking down the length of the room, 28 mm.
- **Aspect / resolution:** 16:9, 2560 × 1440 minimum.
- **Lens / angle:** 28 mm, eye level, slight off-centre so both the partition and the large far wall are visible.
- **Lighting:** cool skylight from above, warm picture lights on the wall and case.
- **Consistency:** midnight-blue walls (the real room has been repainted that colour since 2019); grade matches `19_grand_gallery`.
- **First / last frame:** last frame of the film; the blank planes are where the authentic reproductions are composited.
- **Negative:** global negative, plus: any painted image inside the frames or case, crowds, visible security equipment.

### 5. `02_exterior_approach_hd.png` and `06_hall_napoleon_hd.png`

- **Purpose:** the approach dolly pushes about 3.4× into the pyramid entrance; at 1672 px the glass mullions soften on desktop screens.
- **Prompt:** Upscale and re-detail the supplied image without changing the composition; crisp glass mullions, stone joints and reflections.
- **Aspect / resolution:** 16:9, 3840 × 2160.
- **Consistency:** pixel-aligned with the originals.

## Optional (would improve continuity or mobile)

### 6. `03_exterior_threshold.png` — Scene 03, inside the glass entrance

- **Prompt:** Same pyramid as `02_exterior_approach`, camera now just inside the glass entrance looking down the spiral stair into a warm underground hall, glass lattice overhead against the blue-hour sky, 28 mm, eye level; derive from `02` as image reference.
- **First / last frame:** links the approach push (02) to the hall (06), replacing the light wash.
- **Aspect / resolution:** 16:9, 2560 × 1440.

### 7. Mobile portrait crops — `01_exterior_hero_9x16.png`, `02_exterior_approach_9x16.png`, `06_hall_napoleon_9x16.png`, `19_grand_gallery_9x16.png`

- **Purpose:** phones currently show the centre third of each 16:9 still.
- **Prompt:** Outpaint each supplied image vertically to 9:16 (1440 × 2560) keeping the original centre unchanged; extend sky upward and floor downward only.
- **Negative:** global negative, plus: any new architecture in the extended areas.

### 8. `13_doors_open_matched.png`

- Not required: the opening is animated from the canonical closed frame, so a matched open still adds nothing. Listed so it is not generated by mistake.

## Not needed (covered better by what exists)

- 11_doors_ajar, 12_doors_half: replaced by the hinge animation of `10_doors_closed` (only the leaves move; frame, floor and light stay fixed).
- 25–28 Mona Lisa and Cana displays: the website shows the authentic reproductions floor-to-ceiling on a projection-room stage; AI paintings are never used.
- 30–33 Guardian scenes: the game renders these itself; 33 must come from the real engine (it does: see `docs/qa/` hand-off screenshots).
- 34–38 detail inserts: editorial extras, not needed for the submission.
