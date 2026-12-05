// api/task-registry.js
// This module defines a registry for tasks in the API, allowing for easy management and execution of tasks.

import { computeRelativeCardChoosingBonus, createCardChoosingTimeline, createPostLearningTestTimeline } from '@tasks/card-choosing/index.js';
import { createDelayDiscountingTimeline } from '@tasks/delay-discounting/index.js';
import { createMaxPressTimeline } from '@tasks/max-press-test/task.js';
import { createVigourTimeline, computeRelativePiggyTasksBonus, createPITTimeline, createVigourTestTimeline } from '@tasks/piggy-banks/index.js';
import { createPavlovianLotteryTimeline } from '@tasks/pavlovian-lottery/task.js';
import { createControlTimeline, computeRelativeControlBonus } from '@tasks/control/index.js';
import { createOpenTextTimeline } from '@tasks/open-text/index.js';
import { createReversalTimeline, computeRelativeReversalBonus } from '@tasks/reversal/index.js';
import { createRobotGNGTimeline, computeRelativeRobotGNGBonus } from '@tasks/robot-factory/index.js';
import { createAcceptabilityTimeline } from '@tasks/acceptability-judgment/index.js';
import { createMedicationQuestionnaireTimeline } from '@tasks/medication-questionnaire/index.js';
import { createFishingNetTimeline, computeRelativeFishingNetBonus, FISHING_NET_DEFAULTS } from '@tasks/fishing-net/index.js';

export const TaskRegistry = {
  PILT: {
    name: 'PILT',
    description: 'A task measuring probabilistic instrumental learning in a card choosing scenario',
    createTimeline: createCardChoosingTimeline,
    computeBonus: computeRelativeCardChoosingBonus,
    defaultConfig: {
        task_name: "pilt",
        n_choices: 2,
        valence: "mixed",
        present_pavlovian: true,
        include_instructions: true,
        sequence: 'wk0',
        session: 'wk0'
    },
    sequences: {
        practice: '@tasks/card-choosing/sequences/PILT/trial1_screening.js', // RELMED trial 1's screening sequence
        wk0: '@tasks/card-choosing/sequences/PILT/trial1_wk0.js',
        wk2: '@tasks/card-choosing/sequences/PILT/trial1_wk2.js',
        wk4: '@tasks/card-choosing/sequences/PILT/trial1_wk4.js',
        wk24: '@tasks/card-choosing/sequences/PILT/trial1_wk24.js',
        wk28: '@tasks/card-choosing/sequences/PILT/trial1_wk28.js',
    },
    requirements: {
      css: ['@tasks/card-choosing/styles.css'],
    },
    resumptionRules: {
        enabled: true,
        granularity: 'block', // or 'trial' for finer control
        statePattern: (taskName) => `${taskName}_block_(\\d+)_start`,
        extractProgress: (lastState, taskName) => {
            const match = lastState.match(new RegExp(`${taskName}_block_(\\d+)_start`));
            return match ? parseInt(match[1]) : 0;
        }
    },
    configOptions: {
        task_name: "The name of the task being tested. Default is 'pilt'.",
        n_choices: "Number of choice options presented. Default is 2.",
        valence: "Valence of the stimuli - can be 'both' (includes both punishment and reward blocks), 'mixed' (includes mixed valence blocks), 'punishment', or 'reward'. Default is 'mixed'.",
        present_pavlovian: "Whether to present stimuli for pavlovian conditioning along with trial outcomes. Default is true.",
        include_instructions: "Whether to show instructions before the task. Default is true.",
        sequence: "The key for the sequence to use for the learning phase. Default is 'wk0'.",
        session: "Session identifier to govern session-specific behaviour. Default is 'wk0'. Should be deprecated, with settings exposed."
    }
  },
  WM: {
    name: 'WM',
    description: 'Anne Collins\'s RLWM task',
    createTimeline: createCardChoosingTimeline,
    computeBonus: computeRelativeCardChoosingBonus,
    defaultConfig: {
        task_name: "wm",
        n_choices: 3,
        valence: "reward",
        present_pavlovian: false,
        include_instructions: true,
        sequence: 'wk0',
        session: 'wk0'
    },
    sequences: {
        wk0: '@tasks/card-choosing/sequences/WM/trial1_wk0.js',
        wk2: '@tasks/card-choosing/sequences/WM/trial1_wk2.js',
        wk4: '@tasks/card-choosing/sequences/WM/trial1_wk4.js',
        wk24: '@tasks/card-choosing/sequences/WM/trial1_wk24.js',
        wk28: '@tasks/card-choosing/sequences/WM/trial1_wk28.js',
    },
    requirements: {
      css: ['@tasks/card-choosing/styles.css'],
    },
    resumptionRules: {
        enabled: true,
        granularity: 'block', // or 'trial' for finer control
        statePattern: (taskName) => `${taskName}_block_(\\d+)_start`,
        extractProgress: (lastState, taskName) => {
            const match = lastState.match(new RegExp(`${taskName}_block_(\\d+)_start`));
            return match ? parseInt(match[1]) : 0;
        }
    },
    configOptions: {
        task_name: "The name of the task being tested. Default is 'pilt'.",
        n_choices: "Number of choice options presented. Default is 2.",
        valence: "Valence of the stimuli - can be 'both' (includes both punishment and reward blocks), 'mixed' (includes mixed valence blocks), 'punishment', or 'reward'. Default is 'mixed'.",
        present_pavlovian: "Whether to present stimuli for pavlovian conditioning along with trial outcomes. Default is true.",
        include_instructions: "Whether to show instructions before the task. Default is true.",
        sequence: "The key for the sequence to use for the learning phase. Default is 'wk0'.",
        session: "Session identifier to govern session-specific behaviour. Default is 'wk0'. Should be deprecated, with settings exposed."
    }
  },
  post_PILT_test: {
    name: 'Post PILT Test',
    description: 'A test phase that evaluates learning performance in notional extinction after completing the PILT task',
    createTimeline: createPostLearningTestTimeline,
    defaultConfig: {
        task_name: "pilt_test",
        test_confidence_every: 4,
        sequence: 'wk0'
    },
    requirements: {
      css: ['@tasks/card-choosing/styles.css'],
    },
    sequences: {
      wk0: '@tasks/card-choosing/sequences/PILT-test/trial1_wk0.js',
      wk2: '@tasks/card-choosing/sequences/PILT-test/trial1_wk2.js',
      wk4: '@tasks/card-choosing/sequences/PILT-test/trial1_wk4.js',
      wk24: '@tasks/card-choosing/sequences/PILT-test/trial1_wk24.js',
      wk28: '@tasks/card-choosing/sequences/PILT-test/trial1_wk28.js',
    },
    resumptionRules: {
      enabled: true
    },
    configOptions: {
        task_name: "The name of the test phase - can be 'pilt_test' or 'wm_test'. Default is 'pilt_test'.",
        test_confidence_every: "How often (in trials) to elicit confidence ratings in the test phase. Default is every 4 trials.",
        sequence: "The key for the sequence to use for the test phase - should match the learning phase. Default is 'wk0'.",
    }
  },
  post_WM_test: {
    name: 'Post WM Task Test',
    description: 'A test phase that evaluates learning performance in notional extinction after completing the RLWM task',
    createTimeline: createPostLearningTestTimeline,
    defaultConfig: {
        task_name: "wm_test",
        test_confidence_every: 4,
        sequence: 'wk0'
    },
    requirements: {
      css: ['@tasks/card-choosing/styles.css'],
    },
    sequences: {
      wk0: '@tasks/card-choosing/sequences/WM-test/trial1_wk0.js',
      wk2: '@tasks/card-choosing/sequences/WM-test/trial1_wk2.js',
      wk4: '@tasks/card-choosing/sequences/WM-test/trial1_wk4.js',
      wk24: '@tasks/card-choosing/sequences/WM-test/trial1_wk24.js',
      wk28: '@tasks/card-choosing/sequences/WM-test/trial1_wk28.js',
    },
    resumptionRules: {
      enabled: true
    },
    configOptions: {
        task_name: "The name of the test phase - can be 'pilt_test' or 'wm_test'. Default is 'wm_test'.",
        test_confidence_every: "How often (in trials) to elicit confidence ratings in the test phase. Default is every 4 trials.",
        sequence: "The key for the sequence to use for the test phase - should match the learning phase. Default is 'wk0'.",
    }
  },
  vigour_test: {
    name: 'Vigour Test',
    description: 'A test of knowledge of the stimulus-reward contingencies in the vigour task',
    // The prefixes of the state names this task writes, so a module can tell which task a
    // saved state belongs to when it resumes (see createModuleTimeline).
    statePrefixes: ['vigour_test_'],
    createTimeline: createVigourTestTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
    },
    requirements: {
      css: ['@tasks/piggy-banks/styles.css'],
    },
    resumptionRules: {
      enabled: true
    },
    configOptions: {
    }
  },
  reversal: {
    name: 'reversal',
    description: 'A task measuring probabilistic instrumental reversal learning, using a two squirrel cover story.',
    createTimeline: createReversalTimeline,
    computeBonus: computeRelativeReversalBonus,
    defaultConfig: {
      task_name: "reversal",
      n_trials: 150,
      sequence: 'wk0',
      session: 'wk0',
      preferredOrientation: "landscape"
    },
    sequences: {
        practice: '@tasks/reversal/sequences/trial1_screening.js', // RELMED trial 1's screening sequence
        wk0: '@tasks/reversal/sequences/trial1_wk0.js',
        wk2: '@tasks/reversal/sequences/trial1_wk2.js',
        wk4: '@tasks/reversal/sequences/trial1_wk4.js',
        wk24: '@tasks/reversal/sequences/trial1_wk24.js',
        wk28: '@tasks/reversal/sequences/trial1_wk28.js',
    },
    requirements: {
      css: ['@tasks/reversal/styles.css'],
    },
    resumptionRules: {
        enabled: true
    },
    configOptions: {
        task_name: "The name of the task as it would appear in the bonus object. Default is 'reversal'.",
        n_trials: "Total number of trials in the reversal task. Default is 150.",
        sequence: "The key for the sequence to use for the reversal task. Default is 'wk0'.",
        session: "Session identifier to govern session-specific behaviour. Default is 'wk0'. Should be deprecated, with settings exposed.",
        preferredOrientation: "Preferred device orientation on phones ('portrait' or 'landscape'). On a phone held in the other orientation, a 'please rotate' overlay blocks the task until it is rotated; tablets and desktop are exempt. Default is 'landscape' for reversal."
    }
  },
  robot_gng: {
    name: 'Robot Factory Go/No-Go',
    description: 'Sam Zorowitz\'s orthogonalised go/no-go task, in which robots on a factory conveyor must be repaired or ignored. Crossing the action that pays (go/no-go) with valence (winning points vs avoiding losing them) separates instrumental learning from Pavlovian bias.',
    createTimeline: createRobotGNGTimeline,
    computeBonus: computeRelativeRobotGNGBonus,
    defaultConfig: {
      task_name: "robot_gng",
      n_blocks: 1,
      include_instructions: true,
      animation_duration: 1500,
      trial_duration: 1300,
      feedback_duration: 1200,
      go_button_label: "REPAIR",
      practice_rune_set: "elianto",
      practice_streak: 5,
      max_practice_trials: 50,
      max_instruction_fails: 3,
      points_to_pounds: 0.01,
      save_every_n_trials: 40,
      sequence: 'wk0',
      session: 'wk0',
      preferredOrientation: "landscape"
    },
    // The two study sessions run the identical trial sequence and schedule of confusing
    // feedback; what differs is the rune alphabet (see SESSION_RUNE_SETS in the task's
    // utils.js), so both keys point at the one sequence file. The practice session has its own,
    // short and easy sequence.
    sequences: {
        wk0: '@tasks/robot-factory/sequences/trial_sequence.js',
        wk2: '@tasks/robot-factory/sequences/trial_sequence.js',
        // Short, easy version: 40 trials, 4 runes, no misleading feedback
        practice: '@tasks/robot-factory/sequences/practice_sequence.js',
    },
    requirements: {
      css: ['@tasks/robot-factory/styles.css'],
    },
    // One short block: an interrupted run starts again from the beginning
    resumptionRules: {
        enabled: false
    },
    configOptions: {
        task_name: "The name of the task, used for state updates, data field prefixes and the bonus object. Default is 'robot_gng'.",
        n_blocks: "How many of the runsheets in the loaded sequence to run, at 120 trials each. Default is 1 (the first runsheet and the first half of the confusing-feedback schedule); 2 runs the full original task.",
        include_instructions: "Whether to run the instructions and the four practice robots before the task. Default is true.",
        animation_duration: "How long the robot takes to walk into the scanner before responses are accepted, in milliseconds. Default is 1500.",
        trial_duration: "Length of the response window, from the scanner light coming on, in milliseconds. Default is 1300.",
        feedback_duration: "How long the outcome stays on the machine readout, in milliseconds. Default is 1200.",
        go_button_label: "Label on the on-screen go button shown to touchscreen participants. Keyboard participants press SPACE instead. Default is 'REPAIR'.",
        practice_rune_set: "Rune font used for the practice robots and instruction screens - 'elianto', 'bacs1' or 'bacs2'. The main task draws its own set per participant. Default is 'elianto'.",
        practice_streak: "After one go with each of the four practice robots, a mixed block of all four (random order) runs until this many in a row are correct. Default is 5.",
        max_practice_trials: "Practice trials in all (introductions included) after which the participant continues regardless, with `<task_name>_practice_capped` set. Default is 50.",
        max_instruction_fails: "Attempts at the comprehension check after which the participant continues regardless. Failures are recorded in `<task_name>_instruction_fail`. Default is 3.",
        points_to_pounds: "Pounds per task point, used when folding this task into a module's shared bonus pool. Default is 0.01 (a point is a penny), which gives the task a smaller share of the pool than the money-denominated tasks; raise it to weight the task more heavily.",
        save_every_n_trials: "How often to push data to REDCap, in trials. Default is 40.",
        sequence: "The key for the sequence file to load - 'wk0' or 'wk2'. Both resolve to the same file, since the trial sequence does not vary by session. Default is 'wk0'.",
        session: "Which of the two session variants to run: 'wk0' or 'wk2'. Selects the rune alphabet (wk0 uses BACS1, wk2 uses BACS2 - see SESSION_RUNE_SETS in the task's utils.js). The runes are the only thing that differs, because the rune-to-action mapping is the part a participant learns and could otherwise carry into the next session; the scanner colours are instructed each time, so they stay the same. Default is 'wk0'.",
        preferredOrientation: "Preferred device orientation on phones ('portrait' or 'landscape'). On a phone held in the other orientation, a 'please rotate' overlay blocks the task until it is rotated; tablets and desktop are exempt. Default is 'landscape', since the factory scene is wider than it is tall."
    }
  },
  delay_discounting: {
    name: 'Delay Discounting Task',
    description: 'Measure preferences for smaller-sooner vs larger-later monetary rewards',
    createTimeline: createDelayDiscountingTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
      default_response_deadline: 4000,
      long_response_deadline: 6000,
    },
    requirements: {
      css: ['@tasks/delay-discounting/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    },
    configOptions: {
        default_response_deadline: "Default response deadline in milliseconds. Default is 4000 (4 seconds).",
        long_response_deadline: "Extended response deadline in milliseconds for trials where no deadline warning is displayed. This allows a softer regime for participant populations who need it. Default is 6000 (6 seconds)."
    }
  },
  vigour: {
    name: 'Vigour Task',
    description: 'A task measuring instrumental action vigour as a function of reward rate',
    // Resumed at any point, this task runs again from its first trial, so a bonus it banked
    // before the interruption is replaced by the new run's, not added to it (createModuleTimeline).
    restartsOnResume: true,
    createTimeline: createVigourTimeline,
    computeBonus: () => computeRelativePiggyTasksBonus('vigour_trial'), 
    defaultConfig: {
      task_name: "vigour",
      preferredOrientation: "portrait",
    },
    configOptions: {
      task_name: "The name of the task as it would appear in the bonus object. Default is 'vigour'.",
      preferredOrientation: "Preferred device orientation on phones ('portrait' or 'landscape'). On a phone held in the other orientation, a 'please rotate' overlay blocks the task until it is rotated; tablets and desktop are exempt. Default is 'portrait' for vigour."
    },
    requirements: {
      css: ['@tasks/piggy-banks/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    }
  },
  PIT: {
    name: 'Pavlovian-Instrumental Transfer Task',
    description: 'A task measuring instrumental action vigour in notional extinction, as a function of instrumental reward rate and Pavlovian cues',
    // The prefixes of the state names this task writes, so a module can tell which task a
    // saved state belongs to when it resumes (see createModuleTimeline).
    statePrefixes: ['pit_'],
    // Resumed at any point, this task runs again from its first trial, so a bonus it banked
    // before the interruption is replaced by the new run's, not added to it (createModuleTimeline).
    restartsOnResume: true,
    createTimeline: createPITTimeline,
    computeBonus: () => computeRelativePiggyTasksBonus('pit_trial'),
    defaultConfig: {
      task_name: "PIT",
    },
    configOptions: {
      task_name: "The name of the task as it would appear in the bonus object. Default is 'PIT'."
    },
    requirements: {
      css: ['@tasks/piggy-banks/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    }
  },
  control: {
    name: 'Control Task',
    description: 'Measure control-seeking, information-seeking, and reward-seeking behaviour',
    createTimeline: createControlTimeline,
    computeBonus: computeRelativeControlBonus,
    defaultConfig: {
      session: "wk0",
      max_instruction_fails: 3,
      default_response_deadline: 4000,
      long_response_deadline: 6000,
      task_name: "control",
      warning_expected_n_back: 2
    },
    requirements: {
      css: ['@tasks/control/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    },
    configOptions: {
        session: "Session identifier to govern session-specific behaviour and select stimuli. Default is 'wk0'.",
        max_instruction_fails: "Maximum number of instruction quiz failures allowed before continuing to the task. Default is 3.",
        default_response_deadline: "Default response deadline in milliseconds. Default is 4000 (4 seconds).",
        long_response_deadline: "Extended response deadline in milliseconds for trials where no deadline warning is displayed. This allows a softer regime for participant populations who need it. Default is 6000 (6 seconds).",
        task_name: "The name of the task as it would appear in the bonus object, and for monitoring warnings. Default is 'control'.",
        warning_expected_n_back: "How many jsPsych trials back to check for the previous deadline warning. Default is 2."
    }
  },
  max_press_test: {
    name: 'Max Press Test',
    description: 'A test of maximum key press speed',
    // The prefixes of the state names this task writes, so a module can tell which task a
    // saved state belongs to when it resumes (see createModuleTimeline).
    statePrefixes: ['max_press_rate_'],
    createTimeline: createMaxPressTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
      duration: 7000,  
      validKey: 'j',
      minSpeed: 3.0 
    },
    configOptions: {
        duration: "Duration of the max press test in milliseconds. Default is 7000 (7 seconds).",
        validKey: "The key that participants should press during the test. Default is 'j'.",
        minSpeed: "Minimum speed in presses per second required to pass the test. Default is 3.0, which was the 5th percentile in pilots 7 & 8."
    },
    requirements: {
      css: ['@tasks/max-press-test/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    }
  },
  pavlovian_lottery: {
    name: 'Pavlovian Conditioning Lottery',
    description: 'A lottery task for conditioning Pavlovian associations between visual cues and monetary rewards',
    // The prefixes of the state names this task writes, so a module can tell which task a
    // saved state belongs to when it resumes (see createModuleTimeline).
    statePrefixes: ['pavlovian_lottery_', 'prepilt_conditioning_'],
    createTimeline: createPavlovianLotteryTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
      initial_movement_delay: 50,
      reel_spin_duration: 1500,
      winning_highlight_delay: 450,
      max_result_display_time: 4000,
      continue_message_delay: 1500,
      session: "wk0"
    },
    configOptions: {
        initial_movement_delay: "Initial delay before the slot reel starts moving, in milliseconds. Default is 50.",
        reel_spin_duration: "Duration for which the slot reel spins, in milliseconds. Default is 1500.",
        winning_highlight_delay: "Delay before highlighting the winning outcome, in milliseconds. Default is 450.",
        max_result_display_time: "Maximum time to display the result before automatically continuing, in milliseconds. Default is 4000.",
        continue_message_delay: "Delay before showing the 'Press any key to continue' message, in milliseconds. Default is 1500.",
        session: "Session identifier to select the appropriate stimulus set. Default is 'wk0'.",
    },
    requirements: {
      css: ['@tasks/pavlovian-lottery/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    }
  },
  open_text: {
    name: 'Open Text Questions',
    description: 'A task for answering open text questions',
    createTimeline: createOpenTextTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
      min_words: 30,
      prevent_paste: true,
      writing_time: 120,
      warning_time: 90,
      qs_read_time: 7,
      oq_timelimit_text: 'two minutes',
      no_skip: true,
      timeout_alert_duration: 4,
      max_timeout: 5,
      warning_text: `Didn't catch a response - moving on.`
    },
    configOptions: {
      min_words: "Minimum number of words required for each response. Default is 30.",
      prevent_paste: "Whether to prevent pasting text into the response box. Default is true.",
      writing_time: "Time in seconds allocated for writing each response. Default is 120 seconds.",
      warning_time: "Time in seconds before the end of writing time to display a warning. Default is 90 seconds.",
      qs_read_time: "Extra time in seconds allocated to read  the question before writing time starts. Default is 7 seconds.", 
      oq_timelimit_text: "Text to display indicating the time limit for answering each question. Default is 'two minutes'.",
      no_skip: "Whether to prevent skipping questions if no response is given or time runs out. Default is true.",
      timeout_alert_duration: "Duration in seconds of the timeout/empty response alert. Default is 4 seconds.",
      max_timeout: "Maximum number of timeouts or empty responses allowed before the participant is asked to return their submission. Default is 5.",
      warning_text: "Text to display when a response is not captured before moving on. Default is `Didn't catch a response - moving on.`"
    },
    requirements: {
      css: ['@tasks/open-text/styles.css'],
    },
    resumptionRules: {
        enabled: true,
    }
  },
  medication_questionnaire: {
    name: 'Medication Questionnaire',
    description: 'A short touchscreen questionnaire about the medication the participant was invited to the study for, asked at the start of a session',
    createTimeline: createMedicationQuestionnaireTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
      task_name: "medication_questionnaire",
      include_intro: true,
      allow_unsure: true,
      max_pill_buttons: 5,
      earliest_year: 1970,
      transition_duration: 350,
      input_mode: "auto"
    },
    configOptions: {
      task_name: "The name of the task, used for state updates and data field prefixes. Default is 'medication_questionnaire'.",
      include_intro: "Whether to open with a short welcome screen explaining the questionnaire. Default is true.",
      allow_unsure: "Whether the medicine name and dose questions offer an \"I'm not sure\" button, which records a missing answer rather than blocking the participant. Default is true.",
      max_pill_buttons: "Pills-per-day is answered with buttons 1 to this number minus one, plus an 'N or more' button that opens a keypad. Default is 5.",
      earliest_year: "Earliest year offered in the start date question. Default is 1970.",
      transition_duration: "Duration of the slide transition between questions, in milliseconds. Default is 350.",
      input_mode: "Which controls to show: 'touch' for tap targets and an on-screen keypad, 'keyboard' for typed entry on a machine with a mouse and keyboard, or 'auto' to pick from the device. Default is 'auto'."
    },
    requirements: {
      css: ['@tasks/medication-questionnaire/styles.css'],
    },
    resumptionRules: {
        enabled: false,
    }
  },
  acceptability_judgment: {
    name: 'Acceptability Judgment',
    description: 'Measure participant acceptability of a preceding task',
    // The prefixes of the state names this task writes, so a module can tell which task a
    // saved state belongs to when it resumes (see createModuleTimeline).
    statePrefixes: [],
    createTimeline: createAcceptabilityTimeline,
    computeBonus: () => 0, // No bonus computation for this task
    defaultConfig: {
      task_name: "task",
      game_description: "game you have just completed"
    },
    configOptions: {
      task_name: "Short identifier for the task (used in data field names). Default is 'task'.",
      game_description: "Human-readable description of the game/task. Default is 'game you have just completed'."
    },
    resumptionRules: {
        enabled: false,
    }
  },
  fishing_net: {
    name: 'Fishing Net Task',
    description: 'Incremental goal pursuit task measuring goal persistence and goal-directed selective attention (Holton et al., 2024).',
    createTimeline: createFishingNetTimeline,
    computeBonus: computeRelativeFishingNetBonus,
    defaultConfig: { ...FISHING_NET_DEFAULTS },
    sequences: {
      schedule_01: '@tasks/fishing-net/sequences/schedule_01.js',
      schedule_02: '@tasks/fishing-net/sequences/schedule_02.js',
      schedule_03: '@tasks/fishing-net/sequences/schedule_03.js',
      schedule_04: '@tasks/fishing-net/sequences/schedule_04.js',
      schedule_05: '@tasks/fishing-net/sequences/schedule_05.js',
    },
    requirements: {
      css: ['@tasks/fishing-net/styles.css'],
    },
    resumptionRules: {
      enabled: true
    },
    configOptions: {
      task_name: "The name of the task as it appears in state/bonus tracking. Default is 'fishing_net'.",
      n_trials: "Total number of choice trials in the main task. Default is 100.",
      sequence: "Schedule key ('schedule_01'–'schedule_05') or 'participant_random' for deterministic 1-of-5 participant assignment across sessions. Default is 'schedule_03'.",
      participant_id: "Optional participant identifier used to seed 'participant_random' schedule assignment (falls back to window.participantID).",
      stimulus_set: "Oceanic creature set: 'set_1' (fish/octopus/crab), 'set_2' (seahorse/sea turtle/starfish), or 'session' to alternate across sessions. Default is 'set_1'.",
      session: "Optional session label (e.g. 'Session 1', 'Session 2') used when stimulus_set is 'session' (falls back to window.session).",
      spatial_task_interval: "Interleaved spatial attention check cadence: 0 = every trial, k > 0 = every k+1 trials, null or < 0 = disabled. Default is 0.",
      enforce_response_deadline: "Whether to enforce CoMPACT's soft response deadline warnings on spatial recall probes and fishing choices. Default is true.",
      include_instructions: "Whether to show instructions, compact practice, and comprehension quiz. Default is true.",
      n_practice_trials: "Maximum number of practice choice trials across the 3 practice nets. Default is 12.",
      max_instruction_fails: "Maximum failed comprehension attempts before stopping (non-RELMED contexts). Default is 3.",
      preferredOrientation: "Preferred device orientation on phones ('portrait' or 'landscape'). Default is 'landscape'."
    }
  }
};

// Global settings that apply to all tasks unless overridden
export const globalConfig = {
    max_warnings_per_task: 3, 
    warning_expected_n_back: 1,
    default_response_deadline: 4000,
    long_response_deadline: 6000,
    interimWarning: 5,
    finalWarning: 15
}

export const globalConfigOptions = {
    max_warnings_per_task: "Maximum number of deadline warnings allowed per task. Default is 3.",
    warning_expected_n_back: "How many jsPsych trials back to check for the previous deadline warning. Default is 1.",
    default_response_deadline: "Default response deadline in milliseconds. Default is 4000.",
    long_response_deadline: "Long response deadline in milliseconds. Default is 6000.",
    interimWarning: "Show message about abiding by instructions after participant receives this many warnings in a task. Default is 5.",
    finalWarning: "Show message about abiding by instructions after participant receives this many warnings in a task. Default is 15."
}

