# Robot Factory Go/No-Go Task

An orthogonalised go/no-go task, ported from Sam Zorowitz's [RobotFactory](https://github.com/nivlab/RobotFactory/tree/study02-jspsych) (`study02-jspsych` branch). Robots come down a factory conveyor into a scanner; the participant either **repairs** one (a go response) or **ignores** it (no-go), and gains or loses points.

## The design

Two factors are crossed, which is the point of the task:

| Robot type | Valence (scanner colour) | Action that pays | Outcomes |
| --- | --- | --- | --- |
| 1 | win (blue) | go | +10 correct / +1 incorrect |
| 2 | win (blue) | no-go | +10 correct / +1 incorrect |
| 3 | lose (red) | no-go | −1 correct / −10 incorrect |
| 4 | lose (red) | go | −1 correct / −10 incorrect |

The **scanner light colour** signals valence before the participant acts, and says nothing about which action is correct — it is a pure Pavlovian cue. The **rune on the robot's chestplate** signals which action pays, and has to be learned. Because valence and required action are crossed, the Pavlovian bias (approach when winning, freeze when avoiding loss) shows up as the interaction: go-to-avoid-losing and no-go-to-win are the hard cells.

## Confusing feedback

Feedback is probabilistic: on 20% of trials the two outcomes are swapped, so the correct action pays badly and the participant has to integrate over trials rather than trust any single outcome. These trials are marked `confusing` in the data (the original called them `sham` and drew them at random per trial).

Here they are **not** random. Which trials are confusing is a fixed schedule in `sequences/trial_sequence.js`, identical for every participant and every session, so no participant gets an easier draw than another and differences between them cannot come from the feedback they happened to receive.

The task is divided into miniblocks of 10 trials, each carrying exactly 2 confusing trials — 48 of 240. Verified properties of the shipped schedule:

- exactly 2 per miniblock, one in positions 0–4 and one in 5–9
- each position 0–9 used 4 or 5 times across the 24 miniblocks (`5 4 5 5 5 5 4 5 5 5`), the flattest split possible for 48 slots over 10 positions, and 2 or 3 times within each 120-trial block
- no two confusing trials ever adjacent (minimum gap 2, maximum gap 9)
- mean confusing position 4.46 and 4.63 in the two blocks, against a midpoint of 4.5 — not front- or back-loaded

Miniblocks align with block boundaries, so running one block (`n_blocks: 1`) takes the first 12 miniblocks and inherits the same balance, at 24 confusing trials.

### Balance across robot types

Fixing *when* confusing feedback arrives is only half of it. Which **robot type** meets those trials depends on the order within each quartet, and left to a free shuffle it comes out badly skewed — over 2000 simulated participants the gap between the most- and least-confused robot type averaged 6.6 trials and reached 18. Since valence crossed with required action is exactly what the task contrasts, a cell receiving systematically less misleading feedback is easier to learn for reasons that have nothing to do with the participant.

`chooseQuartetOrders` in `utils.js` therefore assigns the confusing slots deliberately: a greedy pass gives each to the robot type with the fewest so far, then a repair pass moves slots off any over-represented type until the counts are level. On the shipped sequence that is **exactly 12 trials for each of the four robot types, for every participant** (6 each when running one block). A greedy pass alone was not enough — it left go-to-win on exactly 10 of the 48 for every participant, a bias in the group mean rather than noise that averages out.

Everything not pinned by that constraint — the order of the non-confusing trials, and the tie-breaks — is still shuffled per participant, as in the original.

## Structure

1. **Font preload** — the three rune fonts, warmed before any rune is drawn.
2. **Instructions** — ten pages introducing the factory, the scanner and the two valences, drawn inside the factory scene so the participant sees the robot they are reading about.
3. **Four practice robots**, one per cell of the design, each introduced with one go; then a **mixed practice block** of all four in random order until `practice_streak` (5) are right in a row, with at most `max_practice_trials` (50) practice trials in all.
4. **Comprehension check** — five questions; failing sends the participant through a recap and re-asks, up to `max_instruction_fails` times.
5. **Blocks** — `n_blocks` blocks of 120 trials, from the runsheets in the loaded sequence, with a break screen before each.
6. **Finish screen** showing points earned.

Each trial runs: robot walks in (`animation_duration`, 1500 ms) → rune and scanner light fade in and the response window opens (`trial_duration`, 1300 ms) → outcome on the readout (`feedback_duration`, 1200 ms). About 8 minutes per block.

## Responses

Keyboard participants press **SPACE**. On a touchscreen the trial draws a **REPAIR** button, dimmed until the robot is under the scanner. Either way, "do nothing" is the no-go response, and both are recorded as `response: 'go' | 'no-go'` rather than as a keycode.

Presses made *before* the response window opens are recorded in `press_times` as negative offsets rather than discarded — they are the task's main impulsivity signal — but they do not end the trial.

## Files

| File | Contents |
| --- | --- |
| `plugin-robot-gng.js` | One trial: the factory scene, the response window, the outcome |
| `plugin-robot-instructions.js` | Paged instructions drawn inside the scene, with per-page rune and scanner colour |
| `plugin-robot-comprehension.js` | The multiple-choice comprehension check |
| `timeline.js` | Assembles the task; state updates, REDCap saves, bonus accounting |
| `utils.js` | Rune assignment, runsheet expansion, resumption, bonus computation |
| `instructions.js` | Instruction text, practice loops, comprehension loop |
| `styles.css` | The factory scene |
| `sequences/trial_sequence.js` | The runsheets (ported verbatim) and the confusing-feedback schedule |

Fonts live in `assets/fonts/robot-factory/`.

The three plugin scripts are loaded by `examples/robot-gng.html` and by `experiment.html`, which is how the study website runs the task (`?task=robot_gng&session=<label>`). `experiment.html` resolves the website's session label (`Session 2`, `Week 2`, or a key such as `wk2`) to a session variant the same way it does for reversal, and refuses an unknown one.

## Sessions

The task has **two session variants, `wk0` and `wk2`**, and they run the identical trial sequence, the identical schedule of confusing feedback and the identical colours. The only thing that differs is the **rune alphabet**:

| | block 1 | block 2 |
| --- | --- | --- |
| **wk0** — BACS1 | `B Z J R V E T F A C L Q` | `Y H P M U S K D O I G N` |
| **wk2** — BACS2serif | `J W X Z G O C E H Q T Y` | `M B K V R P L S U A F N` |

Characters are typed as Latin letters but render as abstract shapes through the rune font. The two fonts share codepoints but no glyphs, so the sessions have **no visual overlap** — and within a session the two 12-rune sets are disjoint, so no rune repeats across blocks either. Which set goes to block 1 vs block 2, and the order within each set, stay randomised per participant; that is safe precisely because the alphabets are disjoint however the sets fall.

The runes are the right thing to vary, and the only thing that needs to. What a participant can carry from one session to the next is the **rune → action mapping**, because that is the part they learn. The **scanner colour → valence mapping is instructed** at the start of every session rather than learned, so it cannot carry over; varying it would only make the Pavlovian cue a different stimulus each time, which costs comparability on the measure that depends on it. The robots are always grey for the same reason — a decorative change that addresses nothing.

`SESSION_RUNE_SETS` in `utils.js` holds the mapping, and the plugin writes `rune_set` (`bacs1`/`bacs2`) on every trial, so which variant a data row came from is already recorded. An unrecognised `session` is an error: falling back to another session's alphabet would let a participant meet the same runes twice.

**Elianto is not used in the main task.** It is a Latin display font whose glyphs stay recognisable as letters, which would let participants verbally label and rehearse the cues; the two BACS alphabets (Brussels Artificial Character Set) are built to be letter-like but non-nameable. Elianto remains the `practice_rune_set`, where the four practice robots wear the digits `1`–`4` and being easy to tell apart is the point.

The original study shipped six counterbalanced runsheets used in fixed pairs, and shuffled the order of the pair per participant; this port uses the `s00`/`s03` pair and always runs `s00` first. If a study ever needs genuinely distinct orders, the other four are in the upstream repo at `app/static/js/pit-runsheets.js`.

## Bonus

The task earns points, while the rest of the battery is denominated in pounds, and `computeTotalBonus` pools `{earned, min, max}` across tasks — so a task's weight in the shared pool is its `max − min` range. Points are therefore converted at `points_to_pounds`, **0.01 by default** (a point is a penny), which gives this task a range of about £22 against reversal's £148. Raise it to weight the task more heavily; the value only affects the bonus split, never what the participant sees.

## Resumption

None, and no repeats. The task is a single short block (`n_blocks` defaults to 1). If a participant is interrupted once it has started (any `robot_gng_…` state), it is not run again on their return: the timeline is empty, and the data saved up to the interruption (every `save_every_n_trials` trials) is what the task contributes. State is written per trial for the website's records.

Everything random about a run — which rune stands for which robot type, the block assignment, the order within each quartet — is drawn from a generator seeded with the participant id, session and task name, so a participant's run can be reproduced from their id. The example page, with no participant id, stays unseeded.

The end-of-task points readout counts the current sitting only.

## Departures from the original

- Ported from jsPsych 6 to jsPsych 8 (class plugins, `simulate()` support throughout).
- Touchscreen support: the REPAIR button, finger-sized quiz targets, and instruction wording that follows the device.
- The scene is sized from the viewport rather than pinned at 1200 px, and the instruction card and quiz are lifted out of the scene's 1.75× zoom so they survive a phone in landscape. Registered with `preferredOrientation: "landscape"`.
- The gradient background is on the scene wrapper, not `<body>`, so it does not leak into the next task in a module.
- Every CSS class is prefixed `rf-`; the original's bare `.robot`, `.torso` and especially `.instructions` would collide with the rest of the battery.
- Orbitron (the score readout font) was loaded from Google Fonts; it now falls back to a local monospace stack, since the task runs inside a study iframe.
- The pair of runsheets always runs in the same order (`s00`, then `s03`); the original shuffled it.
- The trial's stimulus index is saved as `stimulus_index` (the battery's REDCap upload drops any `stimulus` column).
- Practice: each robot is introduced once, then a mixed block runs to 5 correct in a row (max 50 practice trials, then the participant continues). The original looped each robot until 3 in a row were right and ended the experiment after 60 practice trials.
- Confusing feedback is a fixed, balanced schedule rather than an independent 20% draw per trial, and the quartet ordering is constrained so each robot type meets exactly the same number of confusing trials. See above.
- The rune alphabet is chosen by session rather than drawn at random per participant, so the two sessions share no stimuli. Elianto is dropped from the main task because its glyphs are nameable letters.
- Failing the practice or comprehension check no longer ends the experiment. Attempts are capped and recorded (`<task_name>_practice_capped`, `<task_name>_instruction_fail`) and the participant continues, matching how the rest of the battery treats RELMED participants.

## Attributions

Task and runsheets: Sam Zorowitz (zorowitz@princeton.edu). Factory CSS: Nathan Taylor. Robot CSS: Febby Gunawan.
