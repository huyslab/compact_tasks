/**
 * Fishing Net Task — Timeline Builder & Bonus Computation
 *
 * Implements Eleanor Holton's Fishing Net task for jsPsych 8 / CoMPACT:
 * - Default 100 trials on schedule_03 (configurable via n_trials & sequence)
 * - Configurable spatial attention interval (0 = every trial, k = every k+1 trials, null/-1 = off)
 * - Enforces CoMPACT soft response deadline warnings by default (configurable via enforce_response_deadline)
 * - Mid-session resumption, checkpoint-after-save REDCap persistence, and per-instance normalized bonus scoring
 */

import { fishingNetInstructions } from './instructions.js';
import {
    FISHING_NET_DEFAULTS,
    bindScheduleRow,
    computeMaxPossibleNets,
    parseFishingNetResumption,
    resolveFishingNetSchedule,
    resolveFishingNetStimulusSet,
    shouldRunSpatialTask
} from './utils.js';
import {
    canBeWarned,
    fullscreen_prompt,
    getResumptionState,
    kickOut,
    loadSequence,
    saveDataREDCap,
    updateBonusState,
    updateState
} from '@utils/index.js';

let nextInstanceCounter = 0;
const instanceRegistry = new Map();

function computeInstanceBonus(instanceConfig) {
    if (!instanceConfig) {
        return { earned: 0, min: 0, max: 0 };
    }
    const trials = jsPsych.data.get().filter({
        trial_type: 'fishing-net',
        phase: 'trial',
        is_practice: false,
        fn_instance_id: instanceConfig.instanceId
    });
    const earned = instanceConfig.resumedNetsOffset + trials.values().filter((t) => t.net_completed === true).length;
    const max = computeMaxPossibleNets(
        instanceConfig.scheduleBlocks,
        instanceConfig.nTrials,
        instanceConfig.enforceDeadline
    );

    return {
        earned,
        min: 0,
        max
    };
}

function resolveBonusTargetInstance(target) {
    if (target && instanceRegistry.has(target)) {
        return instanceRegistry.get(target);
    }

    const rows = (typeof jsPsych !== 'undefined' && jsPsych?.data) ? jsPsych.data.get().values() : [];
    for (let i = rows.length - 1; i >= 0; i--) {
        const inst = instanceRegistry.get(rows[i]?.fn_instance_id);
        if (inst && (!target || inst.taskName === target)) {
            return inst;
        }
    }

    if (!target) {
        return null;
    }

    const candidates = Array.from(instanceRegistry.values());
    return candidates.filter((inst) => inst.taskName === target).pop() || null;
}

/**
 * Compute bonus performance for a Fishing Net timeline instance.
 * Earned = number of completed nets (including pre-resumption nets); min = 0;
 * max = exact schedule upper bound for n_trials and deadline setting.
 *
 * @param {string} [target] - Optional fn_instance_id or task_name; defaults to active/latest instance
 * @returns {{ earned: number, min: number, max: number }}
 */
export function computeRelativeFishingNetBonus(target) {
    return computeInstanceBonus(resolveBonusTargetInstance(target));
}

/**
 * Create the complete jsPsych timeline for the Fishing Net task.
 *
 * @param {Object} [rawSettings={}] - Merged configuration from TaskRegistry + runtime overrides
 * @returns {Array} jsPsych timeline array (with `.computeBonus()` helper attached)
 */
export async function createFishingNetTimeline(rawSettings = {}) {
    const settings = {
        default_response_deadline: 4000,
        long_response_deadline: 6000,
        checkpoint_interval: 5,
        ...FISHING_NET_DEFAULTS,
        ...rawSettings
    };

    const scheduleKey = resolveFishingNetSchedule(settings, settings.participant_id ?? window.participantID);
    const requestedStimulusMode = String(settings.stimulus_set ?? 'set_1');
    const stimulusSet = resolveFishingNetStimulusSet(settings, settings.session ?? window.session);

    if (!window.FISHING_NET_SEQUENCES?.[scheduleKey]) {
        const seqPath = settings.__task?.sequences?.[scheduleKey] || `@tasks/fishing-net/sequences/${scheduleKey}.js`;
        await loadSequence(seqPath);
    }

    const scheduleBlocks = window.FISHING_NET_SEQUENCES?.[scheduleKey];
    if (!Array.isArray(scheduleBlocks) || scheduleBlocks.length === 0) {
        throw new Error(
            `Fishing Net sequence "${scheduleKey}" is not loaded. ` +
            `Verify that the sequence file is registered under TaskRegistry.fishing_net.sequences.`
        );
    }

    const nTrials = Number(settings.n_trials ?? 100);
    if (!Number.isFinite(nTrials) || nTrials <= 0) {
        throw new Error(`Invalid n_trials "${settings.n_trials}" for fishing_net.`);
    }

    const checkpointInterval = Math.max(1, Number(settings.checkpoint_interval ?? 5));

    // Handle mid-task resumption before adding instructions so resumed runs skip onboarding
    const rawLastState = settings.__task?.resumptionRules?.enabled !== false ? getResumptionState() : null;
    if (rawLastState === `${settings.task_name}_finish`) {
        console.log(`${settings.task_name} already finished (${rawLastState}); skipping repeat.`);
        const doneTimeline = [];
        doneTimeline.computeBonus = () => ({ earned: 0, min: 0, max: 0 });
        return doneTimeline;
    }
    const parsedResume = rawLastState
        ? parseFishingNetResumption(rawLastState, settings.task_name)
        : null;
    if (parsedResume && window.session_state && window.session_state[settings.task_name]) {
        // Fishing Net reconstructs full cumulative earned/max (pre-resumption + this sitting),
        // so clear any partial banked entry before updateBonusState/computeTotalBonus sums them.
        const { [settings.task_name]: _dropped, ...rest } = window.session_state;
        window.session_state = rest;
    }

    const instanceId = `fn_${++nextInstanceCounter}`;
    const instanceConfig = {
        instanceId,
        taskName: settings.task_name,
        scheduleBlocks,
        nTrials,
        enforceDeadline: Boolean(settings.enforce_response_deadline),
        resumedNetsOffset: parsedResume ? parsedResume.blocksCompleted : 0,
        isResumed: Boolean(parsedResume)
    };
    instanceRegistry.set(instanceId, instanceConfig);
    const bonusSettings = {
        ...settings,
        __task: {
            ...(settings.__task || {}),
            computeBonus: () => computeInstanceBonus(instanceConfig)
        }
    };

    const maxFails = Number(settings.max_instruction_fails ?? window.max_instruction_fails ?? 3);
    const isKickedOut = () =>
        window.context !== 'relmed' &&
        (jsPsych.data.get().last(1).select(`${settings.task_name}_instruction_fail`).values[0] || 0) >= maxFails;

    const saveAndAdvanceCheckpoint = (checkpointState) => {
        if (window.context === 'relmed' || window.context === 'prolific') {
            saveDataREDCap(3, {}, (err) => {
                if (!err) {
                    updateState(checkpointState, false);
                }
            });
        } else {
            updateState(checkpointState, false);
        }
    };

    const timeline = [];

    // Move URL-provided stimulus_set (e.g. 'session') off jsPsych.data.dataProperties
    // so saveUrlParameters() never overwrites the resolved creature set shown on trials.
    timeline.push({
        type: jsPsychCallFunction,
        func: () => {
            const urlStimulusSet = jsPsych?.data?.dataProperties?.stimulus_set;
            if (urlStimulusSet !== undefined) {
                delete jsPsych.data.dataProperties.stimulus_set;
                jsPsych.data.addProperties({ stimulus_set_mode: urlStimulusSet });
            }
        },
        data: {
            trialphase: `${settings.task_name}_init`,
            fn_instance_id: instanceId
        }
    });

    // A saved last catch goes straight to the summary.
    if (parsedResume && parsedResume.totalTrials < nTrials) {
        timeline.push({
            type: jsPsychHtmlButtonResponse,
            css_classes: ['fn-card', 'fn-quiz-card'],
            stimulus: `
                <div class="fn-page-inner">
                    <h2 class="fn-card-title">Welcome back!</h2>
                    <div class="fn-card-body">
                        <p>Resuming from catch ${parsedResume.totalTrials + 1} of ${nTrials} (${parsedResume.blocksCompleted} ${parsedResume.blocksCompleted === 1 ? 'net' : 'nets'} completed).</p>
                    </div>
                </div>
            `,
            choices: ['Continue'],
            button_html: (choice) => `<button type="button" class="fn-btn fn-btn-primary">${choice}</button>`,
            data: {
                trialphase: `${settings.task_name}_resume`,
                fn_instance_id: instanceId,
                stimulus_set: stimulusSet,
                stimulus_set_mode: requestedStimulusMode
            },
            simulation_options: {
                data: { response: 0 }
            },
            on_finish: () => {
                jsPsych.data.addProperties({
                    [`${settings.task_name}_n_warnings`]: 0
                });
                // Preserve the restored checkpoint until a new catch is durably saved
            }
        });
    } else if (!parsedResume && settings.include_instructions !== false) {
        timeline.push(...fishingNetInstructions(settings, instanceId));
    } else if (!parsedResume) {
        timeline.push({
            type: jsPsychCallFunction,
            func: () => {
                jsPsych.data.addProperties({
                    [`${settings.task_name}_n_warnings`]: 0
                });
                updateState(`${settings.task_name}_task_start`);
            },
            data: {
                trialphase: `${settings.task_name}_setup`,
                fn_instance_id: instanceId
            }
        });
    }

    const startBlockIdx = parsedResume ? Math.min(parsedResume.completedBlock, scheduleBlocks.length - 1) : 0;
    const resumeMidBlock = Boolean(parsedResume && !parsedResume.blockFinished && parsedResume.trialInBlock > 0);

    const runState = {
        blockIdx: startBlockIdx,
        rowIdx: resumeMidBlock ? parsedResume.trialInBlock : 0,
        skipFirstBlockStart: resumeMidBlock,
        totalTrials: parsedResume ? parsedResume.totalTrials : 0,
        blocksCompleted: parsedResume ? parsedResume.blocksCompleted : 0,
        bucketItem: resumeMidBlock ? parsedResume.bucketItem : 0,
        bucketContents: resumeMidBlock ? parsedResume.bucketContents : 0,
        trialsInvested: resumeMidBlock ? parsedResume.trialsInvested : 0,
        currentBlockDone: false
    };

    const curBlock = () => scheduleBlocks[runState.blockIdx];
    const curRow = () => curBlock().trials[runState.rowIdx];
    const sharedTrialData = {
        fn_instance_id: instanceId,
        schedule: scheduleKey,
        stimulus_set_mode: requestedStimulusMode
    };

    const startBlockNode = {
        timeline: [
            {
                type: jsPsychFishingNet,
                phase: 'start_block',
                stimulus_set: stimulusSet,
                is_practice: false,
                block: () => curBlock().block,
                trial_in_block: 0,
                total_trial_number: () => runState.totalTrials,
                total_trials_completed: () => runState.totalTrials,
                max_trials: nTrials,
                blocks_completed: () => runState.blocksCompleted,
                goal_size: () => curBlock().goal_size,
                button_label: 'Start fishing',
                data: {
                    trialphase: `${settings.task_name}_start_block`,
                    ...sharedTrialData
                },
                on_start: () => {
                    runState.bucketItem = 0;
                    runState.bucketContents = 0;
                    runState.trialsInvested = 0;
                    runState.currentBlockDone = false;
                }
            }
        ],
        conditional_function: () => !runState.skipFirstBlockStart && runState.totalTrials < nTrials
    };

    const catchTrial = {
        type: jsPsychFishingNet,
        phase: 'trial',
        stimulus_set: stimulusSet,
        is_practice: false,
        ...bindScheduleRow(curBlock, curRow),
        total_trial_number: () => runState.totalTrials + 1,
        total_trials_completed: () => runState.totalTrials,
        max_trials: nTrials,
        blocks_completed: () => runState.blocksCompleted,
        prior_bucket_item: () => runState.bucketItem,
        prior_bucket_contents: () => runState.bucketContents,
        prior_trials_invested: () => runState.trialsInvested,
        include_spatial: () => shouldRunSpatialTask(runState.totalTrials, settings.spatial_task_interval),
        response_deadline: () => {
            if (!settings.enforce_response_deadline) return 0;
            return canBeWarned(settings)
                ? settings.default_response_deadline
                : settings.long_response_deadline;
        },
        show_warning: () => Boolean(settings.enforce_response_deadline && canBeWarned(settings)),
        data: {
            trialphase: settings.task_name,
            ...sharedTrialData
        },
        on_finish: (data) => {
            runState.totalTrials += 1;
            runState.rowIdx += 1;
            runState.skipFirstBlockStart = false;

            if (data.choice === null || (data.spatial_missed_probes || 0) > 0) {
                const prevGenWarnings = parseInt(
                    jsPsych.data.get().last(1).select('n_warnings').values[0] || 0,
                    10
                );
                jsPsych.data.addProperties({ n_warnings: prevGenWarnings + 1 });
            }

            if (data.choice !== null) {
                runState.bucketItem = data.bucket_item;
                runState.bucketContents = data.bucket_contents;
                runState.trialsInvested = data.trials_invested;
                if (data.net_completed) {
                    runState.currentBlockDone = true;
                    runState.blocksCompleted += 1;
                }
            }

            if (data.response_deadline_warning) {
                const prevTaskWarnings = parseInt(
                    jsPsych.data.get().last(1).select(`${settings.task_name}_n_warnings`).values[0] || 0,
                    10
                );
                jsPsych.data.addProperties({
                    [`${settings.task_name}_n_warnings`]: prevTaskWarnings + 1
                });
            }

            updateBonusState(bonusSettings);

            const blockNumber = curBlock().block;
            const checkpointState = data.net_completed
                ? `${settings.task_name}_block_${blockNumber}_finish_total_${runState.totalTrials}_nets_${runState.blocksCompleted}`
                : `${settings.task_name}_block_${blockNumber}_trial_${data.trial_in_block}_total_${runState.totalTrials}_nets_${runState.blocksCompleted}_item_${runState.bucketItem}_contents_${runState.bucketContents}_invested_${runState.trialsInvested}`;

            if (data.net_completed || runState.totalTrials % checkpointInterval === 0 || runState.totalTrials >= nTrials) {
                saveAndAdvanceCheckpoint(checkpointState);
            }
        }
    };

    const catchLoopNode = {
        timeline: [kickOut(settings), fullscreen_prompt, catchTrial],
        conditional_function: () => runState.totalTrials < nTrials && runState.rowIdx < curBlock().trials.length,
        loop_function: () => runState.totalTrials < nTrials && !runState.currentBlockDone && runState.rowIdx < curBlock().trials.length
    };

    // Always celebrate a net completed even if it happened on the final trial (totalTrials === nTrials)
    const finishBlockNode = {
        timeline: [
            {
                type: jsPsychFishingNet,
                phase: 'finish_block',
                stimulus_set: stimulusSet,
                is_practice: false,
                block: () => curBlock().block,
                trial_in_block: 0,
                total_trial_number: () => runState.totalTrials,
                total_trials_completed: () => runState.totalTrials,
                max_trials: nTrials,
                blocks_completed: () => runState.blocksCompleted,
                goal_size: () => curBlock().goal_size,
                prior_bucket_item: () => runState.bucketItem,
                button_label: () => (runState.totalTrials >= nTrials ? 'Finish' : 'Next fishing spot'),
                data: {
                    trialphase: `${settings.task_name}_finish_block`,
                    ...sharedTrialData
                }
            }
        ],
        conditional_function: () => runState.currentBlockDone
    };

    timeline.push({
        timeline: [startBlockNode, catchLoopNode, finishBlockNode],
        conditional_function: () => runState.totalTrials < nTrials && runState.blockIdx < scheduleBlocks.length && !isKickedOut(),
        loop_function: () => {
            runState.blockIdx += 1;
            runState.rowIdx = 0;
            runState.skipFirstBlockStart = false;
            runState.currentBlockDone = false;
            return runState.totalTrials < nTrials && runState.blockIdx < scheduleBlocks.length && !isKickedOut();
        }
    });

    // End summary screen
    timeline.push({
        timeline: [
            {
                type: jsPsychHtmlButtonResponse,
                css_classes: ['fn-card', 'fn-quiz-card'],
                stimulus: () => {
                    const nets = runState.blocksCompleted;
                    const netWord = nets === 1 ? 'net' : 'nets';
                    return `
                        <div class="fn-page-inner">
                            <h2 class="fn-card-title">Fishing complete!</h2>
                            <div class="fn-card-body">
                                <p>Well done! You filled <strong>${nets} ${netWord}</strong> across ${runState.totalTrials} catches.</p>
                            </div>
                        </div>
                    `;
                },
                choices: ['Continue'],
                button_html: (choice) => `<button type="button" class="fn-btn fn-btn-primary">${choice}</button>`,
                data: {
                    trialphase: `${settings.task_name}_complete`,
                    fn_instance_id: instanceId,
                    stimulus_set: stimulusSet,
                    stimulus_set_mode: requestedStimulusMode
                },
                simulation_options: {
                    data: { response: 0 }
                },
                on_finish: () => {
                    saveAndAdvanceCheckpoint(`${settings.task_name}_finish`);
                }
            }
        ],
        conditional_function: () => !isKickedOut()
    });

    timeline.computeBonus = () => computeInstanceBonus(instanceConfig);

    return timeline;
}
