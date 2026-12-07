# Educational impact protocol

**Status: no participant data has been collected.** Everything below is a plan and a tested tool. Any result you present must come from real, consenting adult volunteers.

## What the study asks

Does exploring the website's conservation content, then using it in the Day Shift mission, change what an adult visitor knows about the two paintings and how to protect them?

**Design:**
- Single group, pre-test then post-test, six multiple-choice questions, run entirely in the participant's browser.
- No control group, so a gain shows change, not cause.

## Workflow, as tested in the browser

| Step | What happens | Verified |
|---|---|---|
| 1. Consent | A checkbox ("I am 18 or older and agree…") must be ticked before "Begin pre-test" is enabled. | Yes (existing browser test) |
| 2. Anonymous code | A random UUID is created. No name, email or contact details are asked for. | Yes |
| 3. Pre-test | All six questions must be answered before Submit is enabled. No feedback is shown. | Yes |
| 4. Explore | The website points to the Cana section and the game. | Yes |
| 5. Mission | The Day Shift humidity alarm. | Yes (played with three profiles) |
| 6. Post-test unlock | **Changed in this pass:** unlocks only when the Cana incident has *finished* after the pre-test. That means a correct response resolved it, or nobody answered and it escalated. Previously any recorded decision unlocked it, including a single wrong call made in passing. | Yes (unit tests and browser test) |
| 7. Post-test | The same six questions, again with no feedback. | Yes |
| 8. Result | Before and after scores and change in percentage points, with the note "Individual paired result, not proof that the experience caused learning". | Yes |
| 9. CSV export | One row: participant code, question count, pre, post, gain, gain in percentage points, mission observed, timestamps. | Yes |
| 10. Delete | "Delete my assessment data" asks for confirmation, then removes the study from the browser. | Yes |

Steps cannot be skipped in the interface: the post-test form does not exist until the gate opens. A participant could still clear storage or use another browser. The protocol below handles that by giving each participant a fresh browser profile.

## Question review

| # | Question | Assessment |
|---|---|---|
| 1 | What is the Mona Lisa painted on? | Clear, single correct answer (poplar panel). Taught in the Mona Lisa section. |
| 2 | Which is the largest painting in the Louvre? | Clear. Taught in the Cana section. |
| 3 | Since when has the Mona Lisa been in its protective case in the middle of the Salle des États? | Factual recall of a date (2005). It tests memory more than understanding; acceptable, but the weakest item educationally. |
| 4 | Why did the Cana stay in Paris in 1815? | The correct option combines two facts ("too fragile… and was exchanged"). Watch for partial-knowledge confusion. |
| 5 | What is sfumato? | Clear. |
| 6 | Humidity alarm, crowded room: proportionate first response? | **The item closest to the mission.** The correct option uses the same words as the game's correct response, so it partly measures whether the player remembers the button. Note this when interpreting results. |

**Contamination risk.** The same six questions appear in the website's "Test your eye" quiz, and that quiz shows the right answer straight away. A participant who takes the quiz between the pre- and post-test will score higher for that reason alone. Two options:
- (a) ask participants not to use the quiz during the study (in the instruction sheet below), or
- (b) record whether they used it.

Option (a) needs no code change.

## Participant instruction sheet (give each volunteer a copy)

> **Louvre — Beyond the Frame: optional learning study (about 20 minutes)**
>
> Thank you for helping. Taking part is voluntary, you must be 18 or older, and you can stop at any time.
>
> 1. Open the link we give you in the fresh browser window we prepared. Do not sign in to anything.
> 2. Go to **Learning assessment** (top-right menu → *Chapters* → 09). Tick the consent box and press **Begin pre-test**. Answer all six questions on your own. Guessing is fine.
> 3. Explore the website for about 10 minutes, especially *The Wedding Feast at Cana* and *The painting remembers*. **Please skip the "Test your eye" quiz until you have finished.**
> 4. Press **Play the Security Simulation**, choose **Start playing**, and deal with the humidity alarm in Room 711 until it is resolved.
> 5. Go back to the website's **Learning assessment** and complete the post-test.
> 6. Press **Export anonymous CSV** and send us the file, or let the facilitator save it. Then press **Delete my assessment data** if you wish.
>
> We record no names. Your file contains a random code, your two scores and timestamps.

## Facilitator protocol

1. Recruit 10–20 adult volunteers. Record only how many were invited, started, completed and were excluded.
2. Use a **new browser profile** per participant (Chrome: Profiles → Add, or a guest window). This keeps one participant's notes and answers out of the next.
3. Do not coach. Answer interface questions only.
4. Collect the CSV files into one folder.
5. Run `node tools/study/aggregate.mjs results/*.csv > study-summary.md`. The tool:
   - removes duplicate codes and rejects malformed rows;
   - reports n, mean, SD, median and range for pre, post and gain;
   - lists individual anonymised gains;
   - prints a paired t statistic labelled as descriptive.
6. Report honestly. Example wording: *"In a pilot with N adult volunteers, mean scores went from X to Y out of 6 (mean gain Z percentage points). Without a control group this shows change, not cause."*

## What not to claim

- No "statistically proven learning improvement" from a small convenience sample.
- No claim that the simulated condition numbers are real conservation data.
- If you have no data by the deadline, present the protocol and the working tool as the evaluation plan.
