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
    computeMaxPossibleNets,
    parseFishingNetResumption,
    resolveFishingNetSchedule,
    resolveFishingNetStimulusSet,
    shouldRunSpatialTask
} from './utils.js';
import {
    canBeWarned,
    deepCopySessionState,
    fullscreen_prompt,
    getResumptionState,
    kickOut,
    loadSequence,
    postToParent,
    roundDigits,
    saveDataREDCap,
    updateState
} from '@utils/index.js';

let nextInstanceCounter = 0;
const instanceRegistry = new Map();

function computeInstanceBonus(instanceConfig) {
    if (!instanceConfig) {
        return { earned: 0, min: 0, max: 1 };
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
    if (typeof target === 'string' && instanceRegistry.has(target)) {
        return instanceRegistry.get(target);
    }

    const recordedRows = typeof jsPsych !== 'undefined' && jsPsych?.data
        ? jsPsych.data.get().values()
        : [];

    if (typeof target === 'string') {
        for (let i = recordedRows.length - 1; i >= 0; i--) {
            const inst = instanceRegistry.get(recordedRows[i]?.fn_instance_id);
            if (inst && inst.taskName === target) {
                return inst;
            }
        }
        const byTaskName = Array.from(instanceRegistry.values()).filter((inst) => inst.taskName === target);
        if (byTaskName.length > 0) {
            return byTaskName[byTaskName.length - 1];
        }
    }

    // Prefer the most recent timeline instance that actually ran in the active jsPsych dataset
    for (let i = recordedRows.length - 1; i >= 0; i--) {
        const inst = instanceRegistry.get(recordedRows[i]?.fn_instance_id);
        if (inst) {
            return inst;
        }
    }

    const all = Array.from(instanceRegistry.values());
    return all.length > 0 ? all[all.length - 1] : null;
}

function postFishingNetBonusState(settings, instanceConfig) {
    const updatedSessionState = deepCopySessionState();
    const bonus = computeInstanceBonus(instanceConfig);

    if (instanceConfig.isResumed) {
        // Resumed runs already include resumedNetsOffset + full schedule max
        updatedSessionState[settings.task_name] = {
            earned: roundDigits(bonus.earned),
            min: roundDigits(bonus.min),
            max: roundDigits(bonus.max)
        };
    } else {
        const prev = updatedSessionState[settings.task_name] || { earned: 0, min: 0, max: 0 };
        updatedSessionState[settings.task_name] = {
            earned: roundDigits((prev.earned || 0) + bonus.earned),
            min: roundDigits((prev.min || 0) + bonus.min),
            max: roundDigits((prev.max || 0) + bonus.max)
        };
    }

    postToParent({
        session_state: JSON.stringify(updatedSessionState)
    });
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
        task_name: 'fishing_net',
        n_trials: 100,
        sequence: 'schedule_03',
        stimulus_set: 'set_1',
        spatial_task_interval: 0,
        enforce_response_deadline: true,
        default_response_deadline: 4000,
        long_response_deadline: 6000,
        checkpoint_interval: 5,
        include_instructions: true,
        n_practice_trials: 12,
        max_instruction_fails: 3,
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
    const parsedResume = settings.__task?.resumptionRules?.enabled !== false
        ? parseFishingNetResumption(getResumptionState(), settings.task_name)
        : null;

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

    if (parsedResume) {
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
            on_finish: (data) => {
                data.stimulus_set = stimulusSet;
                data.stimulus_set_mode = requestedStimulusMode;
                jsPsych.data.addProperties({
                    [`${settings.task_name}_n_warnings`]: 0
                });
                // Preserve the restored checkpoint until a new catch is durably saved
            }
        });
    } else if (settings.include_instructions !== false) {
        timeline.push(...fishingNetInstructions(settings, instanceId));
    } else {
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
        totalTrials: parsedResume ? parsedResume.totalTrials : 0,
        blocksCompleted: parsedResume ? parsedResume.blocksCompleted : 0,
        bucketItem: resumeMidBlock ? parsedResume.bucketItem : 0,
        bucketContents: resumeMidBlock ? parsedResume.bucketContents : 0,
        trialsInvested: resumeMidBlock ? parsedResume.trialsInvested : 0,
        currentBlockDone: false
    };

    for (let bIdx = startBlockIdx; bIdx < scheduleBlocks.length; bIdx++) {
        const block = scheduleBlocks[bIdx];
        const isFirstResumedBlock = bIdx === startBlockIdx && resumeMidBlock;
        const firstTrialOffset = isFirstResumedBlock ? parsedResume.trialInBlock : 0;
        const maxRowsInBlock = Math.min(block.trials.length, firstTrialOffset + nTrials);

        const blockChildren = [];

        if (!isFirstResumedBlock) {
            blockChildren.push({
                timeline: [
                    {
                        type: jsPsychFishingNet,
                        phase: 'start_block',
                        stimulus_set: stimulusSet,
                        is_practice: false,
                        block: block.block,
                        trial_in_block: 0,
                        total_trial_number: () => runState.totalTrials,
                        total_trials_completed: () => runState.totalTrials,
                        max_trials: nTrials,
                        blocks_completed: () => runState.blocksCompleted,
                        goal_size: block.goal_size,
                        button_label: 'Start fishing',
                        data: {
                            trialphase: `${settings.task_name}_start_block`,
                            fn_instance_id: instanceId,
                            schedule: scheduleKey,
                            stimulus_set: stimulusSet,
                            stimulus_set_mode: requestedStimulusMode
                        },
                        on_start: () => {
                            runState.bucketItem = 0;
                            runState.bucketContents = 0;
                            runState.trialsInvested = 0;
                            runState.currentBlockDone = false;
                        },
                        on_finish: (data) => {
                            data.stimulus_set = stimulusSet;
                            data.stimulus_set_mode = requestedStimulusMode;
                        }
                    }
                ],
                conditional_function: () => runState.totalTrials < nTrials
            });
        }

        for (let rIdx = firstTrialOffset; rIdx < maxRowsInBlock; rIdx++) {
            const row = block.trials[rIdx];
            blockChildren.push({
                timeline: [
                    kickOut(settings),
                    fullscreen_prompt,
                    {
                        type: jsPsychFishingNet,
                        phase: 'trial',
                        stimulus_set: stimulusSet,
                        is_practice: false,
                        block: block.block,
                        trial_in_block: row.trial,
                        total_trial_number: () => runState.totalTrials + 1,
                        total_trials_completed: () => runState.totalTrials,
                        max_trials: nTrials,
                        blocks_completed: () => runState.blocksCompleted,
                        goal_size: block.goal_size,
                        prior_bucket_item: () => runState.bucketItem,
                        prior_bucket_contents: () => runState.bucketContents,
                        prior_trials_invested: () => runState.trialsInvested,
                        fish_val: row.fish_val,
                        octopus_val: row.octopus_val,
                        crab_val: row.crab_val,
                        fish_x: row.fish_x,
                        fish_y: row.fish_y,
                        octopus_x: row.octopus_x,
                        octopus_y: row.octopus_y,
                        crab_x: row.crab_x,
                        crab_y: row.crab_y,
                        fish_choice_height: row.fish_choice_height,
                        oct_choice_height: row.oct_choice_height,
                        crab_choice_height: row.crab_choice_height,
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
                            fn_instance_id: instanceId,
                            schedule: scheduleKey,
                            stimulus_set: stimulusSet,
                            stimulus_set_mode: requestedStimulusMode
                        },
                        on_finish: (data) => {
                            data.stimulus_set = stimulusSet;
                            data.stimulus_set_mode = requestedStimulusMode;

                            runState.totalTrials += 1;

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

                            postFishingNetBonusState(settings, instanceConfig);

                            const compactContents = Number(runState.bucketContents.toFixed(6));
                            const checkpointState = data.net_completed
                                ? `${settings.task_name}_block_${block.block}_finish_total_${runState.totalTrials}_nets_${runState.blocksCompleted}`
                                : `${settings.task_name}_block_${block.block}_trial_${data.trial_in_block}_total_${runState.totalTrials}_nets_${runState.blocksCompleted}_item_${runState.bucketItem}_contents_${compactContents}_invested_${runState.trialsInvested}`;

                            if (data.net_completed || runState.totalTrials % checkpointInterval === 0 || runState.totalTrials >= nTrials) {
                                saveAndAdvanceCheckpoint(checkpointState);
                            }
                        }
                    }
                ],
                conditional_function: () => (runState.totalTrials < nTrials) && !runState.currentBlockDone
            });
        }

        // Always celebrate a net completed even if it happened on the final trial (totalTrials === nTrials)
        blockChildren.push({
            timeline: [
                {
                    type: jsPsychFishingNet,
                    phase: 'finish_block',
                    stimulus_set: stimulusSet,
                    is_practice: false,
                    block: block.block,
                    trial_in_block: 0,
                    total_trial_number: () => runState.totalTrials,
                    total_trials_completed: () => runState.totalTrials,
                    max_trials: nTrials,
                    blocks_completed: () => runState.blocksCompleted,
                    goal_size: block.goal_size,
                    prior_bucket_item: () => runState.bucketItem,
                    button_label: () => (runState.totalTrials >= nTrials ? 'Finish' : 'Next fishing spot'),
                    data: {
                        trialphase: `${settings.task_name}_finish_block`,
                        fn_instance_id: instanceId,
                        schedule: scheduleKey,
                        stimulus_set: stimulusSet,
                        stimulus_set_mode: requestedStimulusMode
                    },
                    on_finish: (data) => {
                        data.stimulus_set = stimulusSet;
                        data.stimulus_set_mode = requestedStimulusMode;
                    }
                }
            ],
            conditional_function: () => runState.currentBlockDone
        });

        timeline.push({
            timeline: blockChildren,
            conditional_function: () => (runState.totalTrials < nTrials) && !isKickedOut()
        });
    }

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
                on_finish: (data) => {
                    data.stimulus_set = stimulusSet;
                    data.stimulus_set_mode = requestedStimulusMode;
                    saveAndAdvanceCheckpoint(`${settings.task_name}_finish`);
                }
            }
        ],
        conditional_function: () => !isKickedOut()
    });

    timeline.computeBonus = () => computeInstanceBonus(instanceConfig);

    return timeline;
}
