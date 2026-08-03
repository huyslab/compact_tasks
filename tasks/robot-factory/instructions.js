/**
 * Robot Factory go/no-go instructions
 *
 * The instruction sequence alternates explanation with practice: the participant is told about
 * one robot type, practises it until they act correctly three times running, and only then
 * hears about the next. A comprehension check closes the sequence, and failing it sends the
 * participant back through a recap.
 *
 * Ported from Sam Zorowitz's RobotFactory (study02-jspsych, app/static/js/pit-instructions.js),
 * with touchscreen wording and this battery's instruction-failure handling.
 */

import { updateState } from "@utils/index.js";

/**
 * Wording for the go action, which differs by device: keyboard participants press SPACE,
 * touchscreen participants tap the on-screen button drawn by the trial plugin.
 * @param {Object} settings - Task configuration settings
 * @returns {Object} Phrasings used throughout the instructions
 */
function goWording(settings) {
    const touchCapable = navigator.maxTouchPoints > 0;
    return {
        repair: touchCapable
            ? `tap the <b>${settings.go_button_label}</b> button`
            : "press SPACE",
        repairCap: touchCapable
            ? `Tap the <b>${settings.go_button_label}</b> button`
            : "Press SPACE",
        ignore: "do nothing"
    };
}

/**
 * Builds one practice trial plus the loop that repeats it until performance is convincing.
 *
 * The participant has to get the last three attempts right, and take at least `min_practice`
 * attempts, before moving on. Attempts are capped so someone who cannot find the contingency
 * is not trapped here - unlike the original, which ended the experiment at that point, this
 * records the cap and lets them continue into the task.
 *
 * @param {Object} spec - Practice robot definition
 * @param {number} spec.id - Practice robot number, used to separate the data
 * @param {string} spec.rune - Rune to show on the chestplate
 * @param {string} spec.valence - 'win' or 'lose'
 * @param {string} spec.correct_action - 'go' or 'no-go'
 * @param {Object} settings - Task configuration settings
 * @param {Object} appearance - Output of getSessionAppearance()
 * @returns {Object} jsPsych looping timeline
 */
function practiceBlock(spec, settings, appearance) {
    const colors = appearance.colors[spec.valence];

    const trial = {
        type: jsPsychRobotGNG,
        robot_rune: spec.rune,
        rune_set: settings.practice_rune_set,
        scanner_color: colors.scanner,
        outcome_color: colors.outcome,
        outcome_correct: spec.valence === 'win' ? '+10' : '-1',
        outcome_incorrect: spec.valence === 'win' ? '+1' : '-10',
        correct_action: spec.correct_action,
        robot_palette: appearance.robot,
        go_button_label: settings.go_button_label,
        animation_duration: settings.animation_duration,
        trial_duration: settings.trial_duration,
        feedback_duration: settings.feedback_duration,
        data: {
            trialphase: `${settings.task_name}_practice`,
            practice: spec.id,
            block: 0
        }
    };

    let attempts = 0;

    return {
        timeline: [trial],
        on_timeline_start: () => {
            attempts = 0;
            updateState(`${settings.task_name}_practice_${spec.id}_start`, false);
        },
        loop_function: () => {
            attempts++;

            const accuracies = jsPsych.data.get()
                .filter({ practice: spec.id })
                .select('accuracy').values;

            if (attempts >= settings.max_practice_attempts) {
                jsPsych.data.addProperties({
                    [`${settings.task_name}_practice_capped`]: true
                });
                return false;
            }

            if (accuracies.length < settings.min_practice_attempts) return true;

            const lastThree = accuracies.slice(-3);
            return !(lastThree.length === 3 && lastThree.every(Boolean));
        }
    };
}

/**
 * The four practice robots, one per cell of the design: go-to-win, no-go-to-win,
 * no-go-to-avoid-losing and go-to-avoid-losing.
 */
const PRACTICE_ROBOTS = [
    { id: 1, rune: '1', valence: 'win', correct_action: 'go' },
    { id: 2, rune: '2', valence: 'win', correct_action: 'no-go' },
    { id: 3, rune: '3', valence: 'lose', correct_action: 'no-go' },
    { id: 4, rune: '4', valence: 'lose', correct_action: 'go' }
];

/**
 * Builds the comprehension check, wrapped in a loop that recaps the rules and re-asks on
 * failure. After `max_instruction_fails` attempts the participant continues regardless; the
 * number of failures is recorded so it can be used to screen the data later.
 *
 * @param {Object} settings - Task configuration settings
 * @param {Object} appearance - Output of getSessionAppearance()
 * @returns {Object} jsPsych looping timeline
 */
function comprehensionCheck(settings, appearance) {
    const go = goWording(settings);
    const win = appearance.colors.win;
    const lose = appearance.colors.lose;
    const failField = `${settings.task_name}_instruction_fail`;

    const recapPages = {
        type: jsPsychRobotInstructions,
        pages: [
            "Not quite - let's go over the rules once more.",
            `To <b>repair</b> a robot, ${go.repair}. To <b>ignore</b> it, ${go.ignore}.`,
            `If the scanner light is <b><font color=${win.outcome}>${win.name}</font></b>, the robot is <b>SAFE</b>:<br>the correct action earns +10 points, an incorrect one only +1.`,
            `If the scanner light is <b><font color=${lose.outcome}>${lose.name}</font></b>, the robot is <b>DANGEROUS</b>:<br>the correct action loses only -1 point, an incorrect one -10.`,
            "The symbol on the robot's chestplate tells you whether it needs repairing.<br>The points you earn will affect your bonus."
        ],
        scanner_colors: [
            '#FFFFFF00', '#FFFFFF00', win.scanner, lose.scanner, '#FFFFFF00'
        ],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_instruction_recap` }
    };

    // Skipped on the first pass: the recap is only worth showing once an attempt has failed
    const recap = {
        timeline: [recapPages],
        conditional_function: () => {
            const fails = jsPsych.data.get().last(1).select(failField).values[0] ?? 0;
            return fails > 0;
        }
    };

    const quiz = {
        type: jsPsychRobotComprehension,
        prompts: [
            "To <b>repair</b> a robot, what do you do?",
            `When the scanner light is <b><font color=${win.outcome}>${win.name}</font></b>, how many points do you earn for the correct action?`,
            `When the scanner light is <b><font color=${lose.outcome}>${lose.name}</font></b>, how many points do you earn for the correct action?`,
            "<i>True</i> or <i>False</i>: some robots need repairing more often than others.",
            "<i>True</i> or <i>False</i>: the points I earn will affect my bonus payment."
        ],
        options: [
            [go.repairCap.replace(/<\/?b>/g, ''), "Do nothing", "Press ENTER"],
            ["+10", "+1", "-1", "-10"],
            ["+10", "+1", "-1", "-10"],
            ["True", "False"],
            ["True", "False"]
        ],
        correct: [
            go.repairCap.replace(/<\/?b>/g, ''),
            "+10",
            "-1",
            "True",
            "True"
        ],
        preamble: () => {
            let preamble = "To continue, please answer the questions below:";
            const fails = jsPsych.data.get().last(1).select(failField).values[0] ?? 0;
            if (fails === settings.max_instruction_fails - 1) {
                preamble += `<br><span style="color:#f44336;font-weight:bold">This is your last attempt - please read the questions carefully.</span>`;
            }
            return preamble;
        },
        data: { trialphase: `${settings.task_name}_instruction_quiz` },
        on_finish: (data) => {
            if (!data.all_correct) {
                const up_to_now = parseInt(jsPsych.data.get().last(1).select(failField).values[0]) || 0;
                jsPsych.data.addProperties({ [failField]: up_to_now + 1 });
            }
        }
    };

    return {
        timeline: [recap, quiz],
        loop_function: () => {
            const lastQuiz = jsPsych.data.get().filter({ trialphase: `${settings.task_name}_instruction_quiz` }).last(1);
            const allCorrect = lastQuiz.select('all_correct').values[0];
            const fails = jsPsych.data.get().last(1).select(failField).values[0] ?? 0;
            return !allCorrect && fails < settings.max_instruction_fails;
        }
    };
}

/**
 * Builds the full instruction sequence: explanation, four practice robots, recap, and the
 * comprehension check.
 *
 * @param {Object} settings - Task configuration settings
 * @param {Object} appearance - Output of getSessionAppearance()
 * @returns {Array} jsPsych timeline entries
 */
export function robotGNGInstructions(settings, appearance) {
    const go = goWording(settings);
    const win = appearance.colors.win;
    const lose = appearance.colors.lose;

    const instructions_01 = {
        type: jsPsychRobotInstructions,
        pages: [
            "Welcome to the <b>Robot Factory</b> game!",
            "In this game, you will be inspecting robots as they move down the assembly line into the <b>scanner</b>.",
            "Sometimes a robot in the factory will need repair.<br>How often a robot will need repair <b>depends on its type</b>.",
            "There are many different types of robots. Each type of robot<br>can be identified by the <b>unique symbol</b> on its chestplate.",
            `When a robot enters the scanner, you must decide whether to:<br><b>Repair</b> the robot (${go.repair})<br><b>Ignore</b> the robot (${go.ignore})`,
            "You will earn the most points by fixing robots that need repair and ignoring robots that do not.",
            `Importantly, how many points you can win or lose depends<br>on whether the robot is <b><font color=${win.outcome}>SAFE</font></b> or <b><font color=${lose.outcome}>DANGEROUS</font></b>.`,
            `If the scanner is <b><font color=${win.outcome}>${win.name}</font></b>, the robot is <b><font color=${win.outcome}>SAFE</font></b>.<br>You will earn +10 points for correctly repairing or ignoring<br>a safe robot. You will earn only +1 point for incorrect actions.`,
            `Now let's practise with a safe robot. Try to learn whether<br>you should repair it (${go.repair}) or ignore it (${go.ignore}).<br><b>Remember:</b> you will earn +10 points for the correct action.`,
            "<b>HINT:</b> only respond once the robot is in the scanner<br>and the scanner light comes on."
        ],
        // A stand-in rune on the page that introduces chestplate symbols
        robot_runes: ['', '', '', 'O', '', '', '', '', '', ''],
        scanner_colors: [
            '#FFFFFF00', '#FFFFFF00', '#FFFFFF00', '#FFFFF080', '#FFFFFF00', '#FFFFFF00',
            '#FFFFFF00', win.scanner, win.scanner, win.scanner
        ],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_instruction` },
        on_start: () => { updateState(`${settings.task_name}_instructions_start`); }
    };

    const instructions_02 = {
        type: jsPsychRobotInstructions,
        pages: [
            `Now let's practise another type of safe robot.<br>Try to learn whether you should repair this robot (${go.repair})<br>or ignore it (${go.ignore}).`,
            "<b>Remember:</b> not every robot will need repair, and<br>you will earn +10 points for the correct action."
        ],
        scanner_colors: [win.scanner, win.scanner],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_instruction` }
    };

    const instructions_03 = {
        type: jsPsychRobotInstructions,
        pages: [
            `If the scanner is <b><font color=${lose.outcome}>${lose.name}</font></b>, the robot is <b><font color=${lose.outcome}>DANGEROUS</font></b>.<br>You will lose only -1 point for correctly repairing or ignoring<br>a dangerous robot. You will lose -10 points for incorrect actions.`,
            `Now let's practise a dangerous robot. Try to learn whether<br>you should repair it (${go.repair}) or ignore it (${go.ignore}).<br><b>Remember:</b> you will lose only -1 point for the correct action.`
        ],
        scanner_colors: [lose.scanner, lose.scanner],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_instruction` }
    };

    const instructions_04 = {
        type: jsPsychRobotInstructions,
        pages: [
            `Now let's practise another type of dangerous robot.<br>Try to learn whether you should repair this robot (${go.repair})<br>or ignore it (${go.ignore}).`,
            "<b>Remember:</b> some dangerous robots need repair, and<br>you will lose only -1 point for the correct action."
        ],
        scanner_colors: [lose.scanner, lose.scanner],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_instruction` }
    };

    const instructions_05 = {
        type: jsPsychRobotInstructions,
        pages: [
            "Great job! We're almost ready to begin the game.",
            "<b>Remember:</b> not all robots of the same type will need repair, but<br>some types of robot will need repair more often than others.",
            `Pay close attention to the robot's symbol - it will help you<br>decide whether to repair the robot (${go.repair})<br>or ignore it (${go.ignore}).`,
            "Try to earn, and avoid losing, as many points as you can.",
            "At the end of the task, the points you've earned will be<br>converted into a <b>bonus payment</b>.",
            "Next, we will ask you some questions about the task."
        ],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_instruction` }
    };

    // Initialise the counters the practice loops and comprehension check read back
    const initCounters = {
        type: jsPsychCallFunction,
        func: () => {
            jsPsych.data.addProperties({
                [`${settings.task_name}_instruction_fail`]: 0,
                [`${settings.task_name}_practice_capped`]: false
            });
        }
    };

    return [
        initCounters,
        instructions_01,
        practiceBlock(PRACTICE_ROBOTS[0], settings, appearance),
        instructions_02,
        practiceBlock(PRACTICE_ROBOTS[1], settings, appearance),
        instructions_03,
        practiceBlock(PRACTICE_ROBOTS[2], settings, appearance),
        instructions_04,
        practiceBlock(PRACTICE_ROBOTS[3], settings, appearance),
        instructions_05,
        comprehensionCheck(settings, appearance)
    ];
}

/**
 * Screen shown between blocks, so the participant can take a breath before the next one.
 * @param {number} blockNumber - The block about to start (1-indexed)
 * @param {number} nBlocks - Total number of blocks in the task
 * @param {number} nTrials - Number of trials in the block about to start
 * @param {Object} settings - Task configuration settings
 * @param {Object} appearance - Output of getSessionAppearance()
 * @returns {Object} jsPsych trial
 */
export function blockBreak(blockNumber, nBlocks, nTrials, settings, appearance) {
    const minutes = Math.max(1, Math.round(
        nTrials * (settings.animation_duration + settings.trial_duration + settings.feedback_duration) / 60000
    ));

    return {
        type: jsPsychRobotInstructions,
        pages: blockNumber === 1 ? [
            `Get ready to begin <b>block 1 of ${nBlocks}</b>.<br>It will take about ${minutes} minutes.`
        ] : [
            "Take a break for a few moments, and continue when you are ready.",
            `Get ready to begin <b>block ${blockNumber} of ${nBlocks}</b>.<br>It will take about ${minutes} minutes.`
        ],
        rune_set: settings.practice_rune_set,
        robot_palette: appearance.robot,
        data: { trialphase: `${settings.task_name}_block_break` },
        on_start: () => { updateState(`${settings.task_name}_block_${blockNumber}_ready`); }
    };
}
