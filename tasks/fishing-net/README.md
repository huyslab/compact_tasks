# Fishing Net Task

## Overview

CoMPACT adapts the 100-trial post-scan fishing task from [Holton et al. (2024)](https://www.nature.com/articles/s41562-024-01844-5#Sec19) for jsPsych 8.

Participants try to fill as many fishing nets as possible within a fixed number of catches (`n_trials: 100` by default). Each block starts with a new net. Reaching or exceeding its target (`bucket_contents >= goal_size`) earns one money bag. Exact fills count, consistent with the [published model](https://osf.io/download/udajb/) and the supplied Python task. The supplied PsychoJS code used a strict `>` comparison.

### Pilot timing

| Procedure | [Published spatial task, Fig. 1c](https://www.nature.com/articles/s41562-024-01844-5#Fig1) and [Extended Data Fig. 1e](https://www.nature.com/articles/s41562-024-01844-5#Fig6) | Holton’s supplied PsychoPy and PsychoJS spatial code | CoMPACT pilot |
| --- | --- | --- | --- |
| Net feedback after a choice | 2.4 s | 2 s | 2 s in practice and the main task |
| Location probes and fishing choices | Self-paced | Self-paced | Self-paced practice, then CoMPACT soft deadlines of 4 s or 6 s per response |

The two-second feedback follows the supplied code for both staying and switching (`stickTrial_sequence` and `switchTrial_sequence`). The deadlines are a CoMPACT adaptation. Each response gets 4 s, or 6 s on trials where warnings are suppressed. If the pilot proves too fast, set `enforce_response_deadline: false` for self-paced responses without changing feedback duration.

### Training and study versions

CoMPACT uses the [patient study’s](https://www.nature.com/articles/s41562-024-01844-5#Sec32) 12 practice trials and adapts the four questions in the supplied patient files. The paper reports three questions and 250 main trials. CoMPACT provides a spatial warm-up, worked examples and feedback on missed rules before the 100-trial spatial task.

The [BU developmental study poster](https://bucoldlab.org/static/img/news/ipek_flux_2026.jpg) describes 200 trials. Its [conference abstract](https://www.cogneurosociety.org/poster/?id=294) describes recall of three locations before each choice. [Ipek Obek’s public demo](https://iobek04.github.io/fishing-task-demo/) illustrates short prompts. The full child-facing instructions and timings remain unverified.

### Block & Trial Lifecycle

1. **Block start (`phase: 'start_block'`)**: Introduces the new fishing spot and shows the empty net bar at target width `goal_size`.
2. **Spatial attention subtask (`include_spatial: true`, default every trial via `spatial_task_interval: 0`)**:
   - **Go screen**: `"Ready to find the creatures?"` + **Go** button (self-paced).
   - **Flash**: `200 ms` blank oval ocean, then `500 ms` simultaneous flash of all 3 creatures at schedule coordinates `[creature_x, creature_y]`.
   - **Recall** uses three probes in random order. Participants click or tap where the creature shown at the top left flashed. Each probe has its own deadline when enabled. Missing a probe still allows the fishing choice. Recall accuracy affects neither the offers nor the game score.
3. **Fishing choice (`subphase: 'decision'`)**:
   - Three creatures ordered vertically by `fish_choice_height`, `oct_choice_height`, `crab_choice_height` alongside flat bars (`SCALE_MAX_UNITS = 84` across `100cqw`, green positive / crimson negative) over the murky, bubbled water background.
   - **Persist** (choose current creature): adds or subtracts `chosen_offer` (floored at `0`).
   - **Switch** (choose a different creature): forfeits prior net contents and restarts the net with `chosen_offer` (floored at `0`).
   - Missing the choice deadline uses one catch and advances the schedule with the net unchanged.
4. **Net update (`2000 ms`)** shows the change for `1000 ms` (`update_1`) and the resulting net for `1000 ms` (`update_2`). The caught creature appears at its flash location or in the centre when `include_spatial: false`.
5. **Inter-trial prompt (`subphase: 'click_again'`) & Block completion (`phase: 'finish_block'`)**:
   - Clear ocean scenery returns for `start_block`, `go`, `flash`, `click_again`, and `finish_block`.
   - If the net is not yet full and catches remain, shows `"Click to fish again"` (`"Tap to fish again"` on touch) before advancing to the next trial's `"Ready to find the creatures?"` screen.
   - A full net earns `+1` money bag in `finish_block`, including on the last catch. A new net starts if catches remain.

### Scoring & Resumption

- Each full net adds one bag to the game score. Practice scores reset before the main task. Study pay is fixed per session.
- For schedule checks, `computeMaxPossibleNets(scheduleBlocks, nTrials, allowTimeout)` uses dynamic programming to find the maximum number of nets. For 100 catches on `schedule_03`, the maximum is 17 when choices can time out and 16 when self-paced.
- By default, the task requests a save every five catches, at each full net, on the last catch and at task completion. In the CoMPACT website flow, the task posts the data to the host before it sends the checkpoint. The host handles persistence. A resumed game restores the net count and the full precision of any partial net. Reloading after the last catch leads to the summary.

## File Structure

- `index.js`: Entry point re-exporting `timeline.js` and `utils.js`.
- `timeline.js` builds the jsPsych timeline (`createFishingNetTimeline`) and handles schedule loading, resumption, REDCap checkpoints and warnings.
- `instructions.js` introduces the goal first, following Holton’s patient version. The stay/switch example uses the same `stepFishingNetChoice` rules as the game.
- `plugin-fishing-net.js`: Classic script defining `jsPsychFishingNet` (`type: jsPsychFishingNet`), supporting `start_block`, `trial`, `finish_block`, and `spatial_only` phases, plus `data-only` and `visual` simulation modes.
- `utils.js`: Pure ES module (`globalThis.FishingNetCore`) with creature sets (`STIMULUS_SETS`), deterministic schedule/session resolution (`resolveFishingNetSchedule`, `resolveFishingNetStimulusSet`), choice state transitions (`stepFishingNetChoice`), spatial summary metrics (`computeSpatialSummary`), and shared SVG stage renderer (`renderFishingStageHTML`).
- `styles.css`: Responsive container-query stage styling (`.fn-*`), oval submarine window (`.fn-sub-window`), flat sharp bars, and mobile touch targets.
- `sequences/`: Pre-converted schedule bundles (`schedule_01.js`, `schedule_02.js`, `schedule_03.js`, `schedule_05.js`, and `practice.js`).

## Using the Task via the Battery API

Include the plugin script in `<head>` alongside jsPsych core files (CSS and schedule scripts are loaded automatically by `createTaskTimeline()`):

```html
<script src="tasks/fishing-net/plugin-fishing-net.js"></script>
```

Create the task timeline with `createTaskTimeline('fishing_net', config)`:

```javascript
import { createTaskTimeline } from './api/index.js';

const timeline = await createTaskTimeline('fishing_net', {
    n_trials: 100,
    spatial_task_interval: 0,
    enforce_response_deadline: true
});
```

### Configuration Options

| Option | Default | Description |
| --- | --- | --- |
| `task_name` | `'fishing_net'` | Prefix for `trialphase`, `updateState()`, and warning counters. |
| `n_trials` | `100` | Maximum choice trials in the main task. |
| `sequence` | `'schedule_03'` | Pre-generated schedule (`'schedule_01'`, `'schedule_02'`, `'schedule_03'`, `'schedule_05'`), or `'participant_random'` for deterministic 1-of-4 participant assignment. |
| `participant_id` | `window.participantID` | Optional participant identifier used to seed `'participant_random'` schedule assignment (override `participant_id` in config or set `window.participantID`). |
| `stimulus_set` | `'set_1'` | Creature trio: `'set_1'` (fish, octopus, crab), `'set_2'` (seahorse, sea turtle, starfish), or `'session'` to switch across sessions (each trial records the resolved `stimulus_set` alongside `stimulus_set_mode`). |
| `session` | `window.session` | Session label used when `stimulus_set` is `'session'` (empty / `'1'` / `'Session 1'` / `'wk0'` / `'screening'` → `set_1`; later sessions → `set_2`). |
| `spatial_task_interval` | `0` | Spatial check cadence: `0` = every trial, `k > 0` = every `k + 1` trials (e.g. `1` = every other trial), `null` / `-1` / `false` = disabled. |
| `enforce_response_deadline` | `true` | Timed responses for each spatial probe and fishing choice. Set to `false` for self-paced responses. Practice is always self-paced. |
| `default_response_deadline` | `4000` | Global battery deadline (ms) when participant has not exceeded warning limits (`canBeWarned()`). |
| `long_response_deadline` | `6000` | Deadline (ms) on trials where warnings are suppressed. |
| `include_instructions` | `true` | Includes HTML/SVG instructions, spatial warm-up (when spatial enabled), compact practice, and 4-item comprehension quiz. |
| `n_practice_trials` | `12` | Cap across practice nets of 59, 39 and 15 units. Completing all three takes at least 13 catches. |
| `max_instruction_fails` | `3` | Maximum failed quiz attempts before ending outside `relmed` context. |
| `preferredOrientation` | `'landscape'` | Gates phones to landscape orientation via `createTaskTimeline()`. |

### Participant-Random Schedule (Fixed Within Participant) & Multi-Session Creature Sets

To assign each participant randomly (but reproducibly) to 1 of the 4 verified schedules (`schedule_01`, `schedule_02`, `schedule_03`, `schedule_05`) while keeping the **same schedule** across both sessions and switching oceanic creatures on Session 2:

```javascript
// Session 1 (e.g., Session 1 / Week 0)
const session1Timeline = await createTaskTimeline('fishing_net', {
    sequence: 'participant_random',
    participant_id: 'P042',          // Optional if window.participantID = 'P042'
    stimulus_set: 'session',
    session: 'Session 1'             // Resolves to set_1 (fish, octopus, crab)
});

// Session 2 (same participant -> identical schedule, new creatures)
const session2Timeline = await createTaskTimeline('fishing_net', {
    sequence: 'participant_random',
    participant_id: 'P042',          // Same schedule index via deterministic hash
    stimulus_set: 'session',
    session: 'Session 2'             // Resolves to set_2 (seahorse, sea turtle, starfish)
});
```

You can also test this directly via query parameters on `examples/fishing-net.html` or `experiment.html?task=fishing_net`:

```text
examples/fishing-net.html?participant_id=P042&session=Session+2&sequence=participant_random&stimulus_set=session
```

(`examples/fishing-net.html` also accepts `n_trials`, `spatial_task_interval`, `enforce_response_deadline`, `include_instructions`, and `n_practice_trials`.)

## Using `jsPsychFishingNet` Directly

If you assemble a custom jsPsych timeline without `createTaskTimeline()`, load the plugin script, import `utils.js` as an ES module (which registers `globalThis.FishingNetCore`), and link `styles.css`:

```html
<link rel="stylesheet" href="./core/jspsych/jspsych.css" />
<link rel="stylesheet" href="./tasks/fishing-net/styles.css" />
<script src="./core/jspsych/jspsych.js"></script>
<script src="./tasks/fishing-net/plugin-fishing-net.js"></script>
<script type="module" src="./tasks/fishing-net/utils.js"></script>
```

### Standalone Plugin Example

```javascript
const jsPsych = initJsPsych();

const blockStart = {
    type: jsPsychFishingNet,
    phase: 'start_block',
    stimulus_set: 'set_1',
    block: 1,
    goal_size: 34,
    max_trials: 100
};

const singleTrial = {
    type: jsPsychFishingNet,
    phase: 'trial',
    stimulus_set: 'set_1',
    block: 1,
    trial_in_block: 1,
    total_trial_number: 1,
    total_trials_completed: 0,
    max_trials: 100,
    blocks_completed: 0,
    goal_size: 34,
    prior_bucket_item: 0,
    prior_bucket_contents: 0,
    prior_trials_invested: 0,
    fish_val: 5.5,
    octopus_val: 6.7,
    crab_val: 4.7,
    fish_x: 0.17,
    fish_y: 0.23,
    octopus_x: -0.39,
    octopus_y: 0.46,
    crab_x: 0.50,
    crab_y: -0.18,
    fish_choice_height: -0.2,
    oct_choice_height: 0.1,
    crab_choice_height: 0.4,
    include_spatial: true,
    response_deadline: 4000,
    show_warning: true
};

jsPsych.run([blockStart, singleTrial]);
```

### Plugin Parameters

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `phase` | `STRING` | `'trial'` | `'start_block'`, `'trial'`, `'finish_block'`, or `'spatial_only'` (spatial warm-up only). |
| `stimulus_set` | `STRING` | `'set_1'` | `'set_1'` or `'set_2'`. |
| `is_practice` | `BOOL` | `false` | Disables deadlines when `true`. |
| `block`, `trial_in_block`, `total_trial_number` | `INT` | `1` | Block and trial counters. |
| `total_trials_completed`, `blocks_completed` | `INT` | `0` | Completed catches and nets shown in HUD. |
| `max_trials` | `INT` | `100` | Total catches denominator in HUD; suppresses `"Click/Tap to fish again"` on the final trial. |
| `goal_size` | `FLOAT` | `36` | Target net bar units (`SCALE_MAX_UNITS = 84`). |
| `prior_bucket_item`, `prior_bucket_contents`, `prior_trials_invested` | `INT/FLOAT` | `0` | Carry-over net state from prior trial (`prior_bucket_item`: `0` = empty, `1..3` = creature ID). |
| `fish_val`, `octopus_val`, `crab_val` | `FLOAT` | `6` | Offer magnitudes mapped by creature ID (`1` = first, `2` = second, `3` = third in active `STIMULUS_SETS`). |
| `fish_x`, `fish_y`, `octopus_x`, `octopus_y`, `crab_x`, `crab_y` | `FLOAT` | preset | Normalized arena flash coordinates `[-1, +1]` (`+y` up). |
| `fish_choice_height`, `oct_choice_height`, `crab_choice_height` | `FLOAT` | `0.4 / 0.1 / -0.2` | Vertical option order (`top > middle > bottom`). |
| `include_spatial` | `BOOL` | `true` | Runs the Go → flash → 3-probe recall sequence before decision when `true`. |
| `spatial_pre_flash_ms` | `INT` | `200` | Blank pre-flash delay (ms). |
| `spatial_flash_ms` | `INT` | `500` | Simultaneous creature flash duration (ms). |
| `update_duration_ms` | `INT` | `2000` | Total duration of the two net update stages (ms). |
| `response_deadline` | `INT` | `0` | Per-probe & decision timeout in ms (`<= 0` = self-paced). |
| `warning_duration` | `INT` | `1000` | Soft warning toast duration (ms) before advancing on timeout. |
| `show_warning` | `BOOL` | `true` | Shows `"Didn't catch a response - moving on"` banner once per timed-out trial. |
| `button_label` | `STRING` | `''` | Optional label override for `start_block` / `finish_block` buttons. |

### Recorded Data Fields (`phase: 'trial'`)

- **Choice & net state**: `choice` (`1`–`3` or `null`), `chosen_creature`, `chosen_offer`, `switch_trial` (`0`/`1`/`null`), `bucket_item`, `bucket_contents`, `net_completed`, `trials_invested`, `rt`, `pointer_type`, `click_again_rt`, `response_deadline_warning`.
- **Spatial probes**: `include_spatial`, `spatial_go_rt`, `spatial_missed_probes`, `spatial_probes` (array of `{ creature, creature_id, probe_index, target_x, target_y, click_x, click_y, error, rt, pointer_type, timed_out? }`), plus block-relative summaries `spatial_goal_error`, `spatial_alt_mean_error`, `spatial_goal_rt`, `spatial_alt_mean_rt` (`null` on first trial of a block or when timed out).
- **Device telemetry**: `wrong_orientation`, `wrong_orientation_times`, `viewport_width`, `viewport_height`, `viewport_changed`.
- **Timeline metadata added by `timeline.js`**: `trialphase: settings.task_name`, `schedule`, `stimulus_set` (resolved creature set shown), `stimulus_set_mode` (requested mode), `fn_instance_id`.

## Validation & Testing

```bash
# Node logic, schedule fidelity, simulation, and multi-session resumption tests
node --test validation/fishing-net-logic.test.mjs

# Playwright cross-device rendering matrix + real-interaction journey tests
npx playwright test validation/playwright/fishing-net-rendering.spec.js validation/playwright/fishing-net-journey.spec.js --project="*iPhone*" --project="*Pixel*" --project="*Galaxy*" --project="*iPad*" --project="Desktop Chrome*" --project="Desktop Safari*"
```
