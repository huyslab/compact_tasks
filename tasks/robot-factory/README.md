# Robot Factory Go/No-Go Task

An orthogonalised go/no-go task, ported from Sam Zorowitz's [RobotFactory](https://github.com/nivlab/RobotFactory/tree/study02-jspsych) (`study02-jspsych` branch). Robots come down a factory conveyor into a scanner; the participant either **repairs** one (a go response) or **ignores** it (no-go), and gains or loses points.

## The design

Two factors are crossed, which is the point of the task:

| Robot type | Valence | Action that pays | Outcomes |
| --- | --- | --- | --- |
| 1 | win | go | +10 correct / +1 incorrect |
| 2 | win | no-go | +10 correct / +1 incorrect |
| 3 | lose | no-go | −1 correct / −10 incorrect |
| 4 | lose | go | −1 correct / −10 incorrect |

Valence is signalled by the scanner light colour, which differs by session — see [Sessions](#sessions).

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
3. **Four practice robots**, one per cell of the design, each looping until the participant gets three attempts in a row right (minimum `min_practice_attempts`, capped at `max_practice_attempts`).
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

The three plugin scripts are loaded by `examples/robot-gng.html`. The task is registered but is **not** part of any module in `api/module-registry.js`; adding it to one also means adding those three `<script>` tags to `experiment.html`.

## Sessions

**Every session runs the identical trial sequence and the identical confusing-feedback schedule.** All six `sequences` keys in the registry point at the same file; they exist only so that whatever `sequence` a module passes still resolves. What changes between sessions is the surface appearance, which is what stops one session's learning transferring to the next:

| Session | Scanner colours (safe / dangerous) | Robot body |
| --- | --- | --- |
| screening | purple / amber | bronze |
| wk0 | blue / red | grey |
| wk2 | purple / amber | slate |
| wk4 | blue / red | bronze |
| wk24 | purple / amber | grey |
| wk28 | blue / red | slate |

Consecutive sessions always differ in both, and no (scheme, body) pair is used twice. The runes change too — each participant is given one of three alphabets (Elianto, BACS1, BACS2) split into two sets of twelve, drawn afresh each session, so no rune is reused across blocks or sessions. `SESSION_APPEARANCE` in `utils.js` holds the mapping, and each trial records `color_scheme` and `robot_body` so analysis can check a participant really did meet different colours each time.

Two constraints shaped the colour choices:

- **Both pairs separate mainly along the blue-to-warm axis**, the axis preserved under common red-green colour vision deficiencies. The scanner colour *is* the Pavlovian cue; a pair a participant cannot tell apart would remove it entirely.
- **The cool colour is the safe one in both schemes.** Inverting that between sessions would reduce carryover more strongly, but it would also make one session systematically harder for everyone — a session effect, which in a longitudinal battery confounds exactly the change over time the study is measuring.

The original study shipped six counterbalanced runsheets used in fixed pairs; this port uses the `s00`/`s03` pair for all sessions. If a study ever does need genuinely distinct orders, the other four are in the upstream repo at `app/static/js/pit-runsheets.js`.

## Bonus

The task earns points, while the rest of the battery is denominated in pounds, and `computeTotalBonus` pools `{earned, min, max}` across tasks — so a task's weight in the shared pool is its `max − min` range. Points are therefore converted at `points_to_pounds`, **0.01 by default** (a point is a penny), which gives this task a range of about £22 against reversal's £148. Raise it to weight the task more heavily; the value only affects the bonus split, never what the participant sees.

## Resumption

State is written per trial (`robot_gng_block_<b>_trial_<t>`), so an interrupted session restarts part way through a block rather than repeating up to 120 trials. Instructions and practice are not repeated on resume only if the caller drops them — `include_instructions` is a config option, not something resumption decides.

## Departures from the original

- Ported from jsPsych 6 to jsPsych 8 (class plugins, `simulate()` support throughout).
- Touchscreen support: the REPAIR button, finger-sized quiz targets, and instruction wording that follows the device.
- The scene is sized from the viewport rather than pinned at 1200 px, and the instruction card and quiz are lifted out of the scene's 1.75× zoom so they survive a phone in landscape. Registered with `preferredOrientation: "landscape"`.
- The gradient background is on the scene wrapper, not `<body>`, so it does not leak into the next task in a module.
- Every CSS class is prefixed `rf-`; the original's bare `.robot`, `.torso` and especially `.instructions` would collide with the rest of the battery.
- Orbitron (the score readout font) was loaded from Google Fonts; it now falls back to a local monospace stack, since the task runs inside a study iframe.
- Confusing feedback is a fixed, balanced schedule rather than an independent 20% draw per trial, and the quartet ordering is constrained so each robot type meets exactly the same number of confusing trials. See above.
- The colour scheme and robot body vary by session, since every session runs the same sequence.
- Failing the practice or comprehension check no longer ends the experiment. Attempts are capped and recorded (`<task_name>_practice_capped`, `<task_name>_instruction_fail`) and the participant continues, matching how the rest of the battery treats RELMED participants.

## Attributions

Task and runsheets: Sam Zorowitz (zorowitz@princeton.edu). Factory CSS: Nathan Taylor. Robot CSS: Febby Gunawan.
