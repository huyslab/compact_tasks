/**
 * Robot Factory go/no-go task timeline
 *
 * Assembles the instruction sequence, the practice robots, and the main blocks of the
 * orthogonalised go/no-go task into a timeline the API can drop into a module.
 *
 * The task, and the runsheets driving it, are Sam Zorowitz's; see nivlab/RobotFactory
 * (study02-jspsych branch). What is added here is this battery's plumbing: state updates for
 * resumption, periodic REDCap saves, bonus accounting and the fullscreen/kick-out guards.
 */

import {
    kickOut,
    fullscreen_prompt,
    updateState,
    updateBonusState,
    saveDataREDCap
} from "@utils/index.js";

import {
    drawRuneAssignment,
    buildRobotGNGBlocks,
    seedRobotGNGRandom,
    totalRobotGNGPoints,
    configureRobotGNGScoring
} from "./utils.js";

import { robotGNGInstructions, blockBreak } from "./instructions.js";

/**
 * Warms the three rune fonts before any rune is shown.
 *
 * Browsers only fetch a webfont when something on the page needs it, so without this the first
 * robot of a block would be waiting on a font request while its rune is meant to fade in. The
 * rune faces are the whole stimulus here, so that is worth a trial of its own.
 */
function preloadRuneFonts(settings) {
    return {
        type: jsPsychCallFunction,
        async: true,
        func: (done) => {
            if (!document.fonts) {
                done();
                return;
            }
            Promise.all([
                document.fonts.load('16px RFElianto'),
                document.fonts.load('16px RFBACS1'),
                document.fonts.load('16px RFBACS2')
            ]).catch((error) => {
                console.warn('Robot Factory rune fonts failed to load:', error);
            }).then(() => done());
        },
        data: { trialphase: `${settings.task_name}_font_preload` }
    };
}

/**
 * Builds the timeline for one block of trials.
 *
 * @param {Array<Object>} block - Trial parameters for this block, from buildRobotGNGBlocks
 * @param {Object} settings - Task configuration settings
 * @returns {Object} jsPsych timeline node
 */
function createBlockTimeline(block, settings) {
    return {
        timeline: [
            kickOut(settings),   // Exclude participants who have collected too many warnings
            fullscreen_prompt,   // Send them back to fullscreen if they left it
            {
                type: jsPsychRobotGNG,
                robot_rune: jsPsych.timelineVariable('robot_rune'),
                rune_set: jsPsych.timelineVariable('rune_set'),
                scanner_color: jsPsych.timelineVariable('scanner_color'),
                outcome_color: jsPsych.timelineVariable('outcome_color'),
                outcome_correct: jsPsych.timelineVariable('outcome_correct'),
                outcome_incorrect: jsPsych.timelineVariable('outcome_incorrect'),
                correct_action: jsPsych.timelineVariable('correct_action'),
                go_button_label: settings.go_button_label,
                animation_duration: settings.animation_duration,
                trial_duration: settings.trial_duration,
                feedback_duration: settings.feedback_duration,
                data: {
                    trialphase: settings.task_name,
                    block: jsPsych.timelineVariable('block'),
                    trial: jsPsych.timelineVariable('trial'),
                    miniblock: jsPsych.timelineVariable('miniblock'),
                    stimulus_index: jsPsych.timelineVariable('stimulus_index'),
                    robot: jsPsych.timelineVariable('robot'),
                    valence: jsPsych.timelineVariable('valence'),
                    action: jsPsych.timelineVariable('action'),
                    confusing: jsPsych.timelineVariable('confusing')
                },
                on_finish: () => {
                    const last = jsPsych.data.get().last(1);
                    const trial_number = last.select('trial').values[0];
                    const block_number = last.select('block').values[0];

                    // Per-trial state, so an interrupted session resumes part way through a
                    // block rather than repeating all 120 trials
                    updateState(`${settings.task_name}_block_${block_number}_trial_${trial_number}`, false);

                    updateBonusState(settings);

                    const n_trials = jsPsych.data.get().filter({ trialphase: settings.task_name }).count();
                    if (n_trials % settings.save_every_n_trials === 0) {
                        saveDataREDCap(3);
                    }
                }
            }
        ],
        timeline_variables: block
    };
}

/**
 * Creates the complete timeline for the Robot Factory go/no-go task.
 *
 * @param {Object} settings - Task configuration settings
 * @param {string} settings.task_name - Name used for state updates, data fields and the bonus
 * @param {number} settings.n_blocks - How many runsheets from the loaded sequence to use
 * @param {boolean} settings.include_instructions - Whether to run instructions and practice
 * @param {number} settings.points_to_pounds - Conversion rate used for the bonus
 * @returns {Array} jsPsych timeline
 */
function createRobotGNGTimeline(settings) {
    configureRobotGNGScoring(settings);

    // No resumption and no repeats: a participant who was interrupted once the task had started
    // does not do it again. The data saved up to the interruption is what the task contributes.
    if (typeof window.last_state === 'string' && window.last_state.startsWith(`${settings.task_name}_`)) {
        console.log(`${settings.task_name} was started before an interruption (${window.last_state}); not repeating it.`);
        return [];
    }

    // Same participant and session, same runes and robot order (reproducible from the id)
    seedRobotGNGRandom(window.participantID ? `${window.participantID}|${settings.session}|${settings.task_name}` : '');

    // The rune alphabet comes from the session and the block assignment is drawn per
    // participant; both have to be settled before the main blocks are built. The plugin records
    // rune_set on every trial, which is what marks which session variant a row came from.
    const aesthetics = drawRuneAssignment(settings);

    let procedure = [preloadRuneFonts(settings)];

    if (settings.include_instructions) {
        procedure = procedure.concat(robotGNGInstructions(settings));
    }

    const blocks = buildRobotGNGBlocks(settings, aesthetics);

    blocks.forEach((block) => {
        procedure.push(blockBreak(block[0].block, settings.n_blocks, block.length, settings));
        procedure.push(createBlockTimeline(block, settings));
    });

    procedure.push({
        type: jsPsychHtmlButtonResponse,
        css_classes: ['instructions'],
        stimulus: () => `<p>Great job - you've finished the robot factory.</p>
            <p>You earned <b>${totalRobotGNGPoints()} points</b>.</p>`,
        choices: ['Continue'],
        data: { trialphase: `${settings.task_name}_finish` },
        on_start: () => { updateState(`${settings.task_name}_finish`); },
        on_finish: () => { saveDataREDCap(3); }
    });

    return procedure;
}

// computeRelativeRobotGNGBonus is deliberately not re-exported here: index.js star-exports both
// this module and utils.js, and a name exported by both would become ambiguous and drop out.
export { createRobotGNGTimeline };
