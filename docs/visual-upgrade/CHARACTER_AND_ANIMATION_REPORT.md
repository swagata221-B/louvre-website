# Characters and animation

## What changed

**Before:** every person in the game (player guard, AI guards, suspects, the Night Shift watchers and all visitors) was a procedural figure built from boxes, capsules and spheres, animated by rotating limbs with sine waves. The crowd used its own simplified instanced figures.

**After:** all of them are rigged, skinned characters from Quaternius's CC0 *Ultimate Modular Men* and *Ultimate Modular Women* packs, driven by retargeted clips from his CC0 *Universal Animation Library 1 & 2*. The old procedural figures stay in the code as a fallback if the models fail to load.

| | Before | After |
|---|---|---|
| Player guard | box-and-capsule figure, painted navy | female or male guard in a fitted navy uniform, light-blue shirt and dark tie, with belt and buckle, handheld radio with antenna, gold badge, clip-on ID card and shoulder microphone (procedural accessories bound to the skeleton) |
| Visitors | instanced primitive figures | 11 outfits (low quality: 4, medium: 8, high: 11), each visitor with its own skin, hair, top and trouser colours, height 0.96–1.04× |
| Crowd rendering | instanced primitives | GPU-skinned instanced crowd: one draw per outfit, bone matrices baked into a float texture, per-visitor animation phase, colours and walk/idle blend; visitors outside the view radius are culled |
| Shipped size | 0 | 1.6 MB of models (11 bodies at 66–96 KB, two animation sets at ~370 KB), meshopt-compressed |

## Animation set

15 clips retargeted to both skeletons with `tools/characters/build-characters.mjs`:

idle · idle_look · idle_talk · idle_radio · idle_arms · walk · walk_formal · jog · sprint · jump_start · jump_loop · jump_land · interact · turn_l · turn_r

Retargeting maps each target bone to the source bone in world space, so differences in rest pose are removed before the motion is applied. Hip height is scaled per rig. Fingers are relaxed toward the rest pose so hands do not curl into claws, and arms in the walking and idle clips are brought in slightly toward the body.

## How the guard moves

- **Walk, jog, sprint** blend continuously by speed (blend points 1.65, 4.1 and 7.4 m/s).
- **No foot sliding:** the clip does not play at a fixed rate. Its phase advances by distance travelled ÷ measured stride length of that gait, scaled by the character's height, so feet stay planted at any speed between gaits.
- **Start and stop** ease in and out over about 0.1 s instead of popping; a gentle forward lean comes from acceleration and a bank from turning.
- **Jump** uses the airborne loop, then a landing clip with a short weight transfer.
- **Idle** breathes and, after standing still for a while, the guard looks around.
- **Radio:** whenever a radio message plays, the guard raises the handset (`idle_radio`).
- **Inspect:** pressing E on a painting plays the reach gesture (`interact`).
- Footstep sounds fire twice per stride, timed from the same stride phase that drives the legs.

The same system drives AI guards, suspects and walkers. Hats, masks and watcher eyes are now placed from each character's real height instead of a fixed 1.9 m.

## Camera

- First-person eye height follows the guard's height (93.5% of body height) instead of a fixed 1.66 m.
- Switching from third to first person now dollies into the head over about 0.35 s instead of cutting.
- Third-person follow, shoulder offset, sprint FOV widening and wall collision are unchanged; they were already in place and tested.

## Honest assessment

These are stylised low-poly characters, not photoreal or AAA humans. Faces are simple, clothing is part of the body mesh, and there is no cloth simulation, facial animation or foot IK on stairs. They are a large step up from the primitive figures: real proportions, real skinned motion, distinct outfits, and a guard who reads as a guard.
