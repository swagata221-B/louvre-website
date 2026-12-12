# Judge questions and answers

Short, honest answers you can say in under 30 seconds. "We don't know yet" is fine when it is true.

## Impact and education

1. **Does it actually teach anything?** We don't have proof yet. We built a pre/post assessment, and the pilot with adult volunteers [is running / gave these numbers]. Without a control group it can show change, not cause.
2. **Why should knowledge matter if you don't punish uninformed players?** Because the painting responds to the decision, not the reading. Informed players get a bonus and, more importantly, they choose well more often. Punishing people for not reading would teach them to resent the reading.
3. **Who is this for?** Visitors before a museum trip, students studying art history, and anyone curious about how conservation decisions are made.
4. **Isn't six questions too few?** For a pilot it keeps the study short enough that people finish it. Each question maps to something on the website. The humidity question maps directly to the mission.
5. **Couldn't people just remember the quiz answers?** Yes, and we found that the website quiz shares the questions. Our protocol asks participants to skip the quiz during the study. That is a limitation we state.
6. **What is the real-world impact?** Making invisible museum work visible: why a room gets closed, why plastic sheeting is a bad idea. Small, but people do get angry about closed rooms without knowing why.
7. **How did you choose the conservation content?** From the Louvre's own descriptions of the Salle des États and general conservation principles: canvas responds to humidity, and stable climate beats emergency covering. We describe the model as illustrative.
8. **Would a conservator agree with the game's "right" answer?** We believe metering entry and stabilising the climate is the proportionate first response. We'd like a conservator to review the wording; that's on our next-steps list.

## Creativity and innovation

9. **Virtual galleries already exist (a 2026 winner was one). What's new?** The loop. The website teaches, the game asks you to use it, and the painting remembers what you did and shows it back on the website. Most tours end at the caption.
10. **Why a security guard?** Guards are the people physically present when something goes wrong. It's a role that makes conservation a decision rather than a lecture.
11. **Why fiction (Le Caméléon, the Phantom)?** To give people a reason to walk the whole museum. All fictional parts are labelled as such; the security procedures are not real Louvre procedures.
12. **Where is the art in this?** The paintings themselves, the cinematic reconstruction, and a decision about what a painting "remembers". Living Canvas puts the consequence on the image.
13. **Why no fighting in the chase?** It's a museum. A pursuit you win by running and cutting corners fits a guard better than a brawl.

## Execution and technology

14. **What is it built with?** TypeScript, React, Vite and three.js; Zustand for state; Web Audio for sound. Hosted on GitHub Pages.
15. **How do the website and game share data without a server?** Both read and write the same browser storage key. Use another browser or a fresh profile and you start fresh.
16. **Why not a backend?** The demo works anywhere and stores no personal data. The study export is a file the participant chooses to share.
17. **How is the Louvre modelled?** From a hand-built floor plan of galleries, doors and stairs across five levels, using public plans. Room numbers match; exact dimensions are approximate.
18. **Where do the characters come from?** CC0 models and animations by Quaternius. We wrote a tool to retarget 15 animations onto them and blend walking speed so feet don't slide.
19. **How do you draw a crowd without killing the frame rate?** GPU skinning with instanced meshes: one draw call per outfit, with animation baked into a texture and visitors outside the view culled.
20. **How fast does it run?** Honest answer: we could only measure on a software renderer with no GPU, at roughly 1–3 frames per second there. Real hardware will be much faster, but we haven't measured it yet. Low/Medium/High settings exist.
21. **How do you know it works?** 95 unit tests and 21 browser tests run in CI; one workflow gates deployment, another runs every gameplay suite. We also played each mode with QA scripts and recorded videos.
22. **What broke recently?** The Night Shift finale could not be finished: its lines were hidden behind a panel. The QA pass caught it and a browser test now guards it.
23. **Does it work on phones?** The layout and touch controls work in phone emulation, portrait and landscape. We haven't confirmed it on physical devices yet.
24. **Accessibility?** Keyboard controls, visible focus, reduced-motion support, screen-reader-visible AI labels, and accessible names that match the visible text. Not yet audited with a real screen reader user.
25. **How long does it take to load?** The website paints in about 0.3 s locally and downloads about 5.6 MB, mostly images. The game downloads about 19 MB before the first shift (1.4 MB of code, 1.6 MB of character models, the rest painting images and atlases). On our machine with no GPU it took about 24 s to become playable at the default Medium setting (about 48 s on High, which downloads larger textures). Real hardware should be faster, but we haven't measured it.

## Ethics, licensing and AI

26. **Did you use AI?** Yes: ChatGPT and Claude helped write and test code and drafts. The cinematic architecture images are AI-generated and labelled. The paintings are not AI.
27. **Why AI images of the Louvre instead of photos?** For a consistent cinematic sequence without licence problems. They are labelled as reconstructions on screen.
28. **Do you have rights to the paintings?** The reproductions are public domain (Public Domain Mark on Wikimedia Commons). The photographs are CC BY-SA and credited.
29. **Is this affiliated with the Louvre?** No. It's a fan-made educational project, and it says so on the website and in the game.
30. **Are the condition scores real?** No. They are a simulation for teaching, and the interface says so wherever they appear.
31. **Is the forgery UV scan real?** No. It's a simplified teaching tool, and the panel says so.
32. **What data do you collect?** None on a server. Study answers stay in the participant's browser until they export a file themselves.

## Product and presentation

33. **What would you build next with more time?** Run the study properly, test on real devices, add more paintings, and have a conservator review the content.
34. **Could a museum use this?** As a pre-visit or classroom activity, yes. It would need their content team, and a check of the simulation by their conservators.
35. **What was hardest?** Making the consequence fair, and making the detective clues require thought without confusing people.
36. **What are you proudest of?** That a player who reads one paragraph can make a better decision about a real painting, and see the result on that painting afterwards.
37. **Why should this win?** It is not only a gallery. It connects learning to a decision and the decision to a visible consequence. The whole loop works live, and we're honest about what is simulated and what isn't.
38. **What doesn't work yet?** No study data yet, no physical-device performance numbers, and the Missing Masterpiece is hard to trigger on purpose because guards often prevent the theft.
