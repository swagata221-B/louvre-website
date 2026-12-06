# Remaining limitations

Plain statement of what this upgrade did not reach, so nothing is hidden.

## Visual quality

- **Not AAA.** The characters are stylised low-poly CC0 models. They are far more convincing than the old primitive figures, but faces are simple, there is no facial animation, hair and clothing are part of the body mesh, and there is no cloth simulation.
- **No foot IK.** Feet are planted by stride matching on flat floors. On stairs and slopes the feet can float or clip slightly.
- **No root-motion turning.** Turning on the spot uses body rotation plus banking; the `turn_l`/`turn_r` clips are retargeted but not yet triggered.
- **Visitor variety** is 11 outfits recoloured per visitor. Close up, repeated body shapes are noticeable in big crowds.
- **Rooms** gained wood grain, relief and roughness variation on floors and plaster walls, and four lighting moods. Geometry is unchanged: there are no new mouldings, coffers, radiator grilles, signage or furniture models, and no baked lighting or reflections.
- **Lighting moods** are available from the pause menu (Day, Evening, Night, Alarm drill) in every mode except the Night Shift story, which keeps its own darkness. The Day Shift does not move from day to evening on its own as the clock runs.
- **Picture lights** still come from one moving spotlight on the nearest highlight rather than a dedicated light per painting.

## Audio

- All sound is generated live with Web Audio (original, no files). Music and sound effects now have separate volume sliders on separate audio buses. A meter on the browser's audio thread confirmed that each slider controls its own bus and that settings survive a reload. Nobody has listened to it on speakers or headphones in this pass.
- There is no recorded ambience (crowd murmur, HVAC) and no surface-dependent footsteps (marble vs parquet).

## Mobile

- On phones held sideways, the alerts list is shorter (scrollable) so it no longer covers the minimap or the thumb buttons. In the first mission this means the four decision buttons sit below the fold of the alert card and need a short scroll on small phones.
- Portrait phones were not re-designed in this pass.

## Performance and testing

- All performance figures were measured with Chrome's software renderer (SwiftShader) in a cloud machine with 2 CPU cores and **no GPU**. They compare before and after fairly but say nothing about frame rates on real phones or laptops; a real-device check is still needed.
- The game's JavaScript grew by about 92 KB (29 KB gzip) for the model loader, mesh decompression and skinning code, plus 1.6 MB of character models loaded once.
- Videos were recorded with a paused, frame-stepped browser clock, so motion is shown at true game speed even though the software renderer is slow. They are not real-time screen recordings.

## Pursuit

- The accomplice only runs on the floor he is on: stairs and escalators end his run, and he dodges within the room instead.
- There is no stamina, no tackle animation and no crowd reaction; he is stopped when the guard reaches him.
- The chase exists only in the Day Shift. It is tuned by hand (8 m trigger, 6.4–7.0 m/s against the guard's 7.4 m/s sprint) and has not been play-tested with real players.
