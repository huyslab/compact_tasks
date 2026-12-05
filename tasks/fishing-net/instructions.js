/**
 * Fishing Net Task — Instructions, Compact Practice & Comprehension Quiz
 *
 * Recreates all visual examples dynamically using renderFishingStageHTML()
 * (no static instruction/quiz screenshots, no PIS, no debrief).
 */

import { FISHING_NET_PRACTICE } from './sequences/practice.js';
import {
    getCreatures,
    getOrderedOptions,
    renderFishingStageHTML,
    resolveFishingNetStimulusSet,
    shouldRunSpatialTask
} from './utils.js';
import { createInstructionsKickOut, updateState } from '@utils/index.js';

function isSpatialEnabled(settings) {
    const interval = settings.spatial_task_interval;
    if (interval === null || interval === false || interval === undefined) return false;
    const num = Number(interval);
    return !Number.isNaN(num) && num >= 0;
}

function makeProgressHeader(stepIndex, totalSteps, label) {
    const dots = Array.from({ length: totalSteps }, (_, i) => {
        const cls = i < stepIndex ? ' fn-dot-done' : (i === stepIndex ? ' fn-dot-current' : '');
        return `<span class="fn-dot${cls}"></span>`;
    }).join('');
    return `
        <div class="fn-card-header">
            <span class="fn-card-step">${label}</span>
            <div class="fn-progress-dots" aria-hidden="true">${dots}</div>
        </div>
    `;
}

function makePageHTML({ stepIndex, totalSteps, label = 'Instructions', title, bodyHTML, previewHTML = '' }) {
    return `
        <div class="fn-page-inner">
            ${makeProgressHeader(stepIndex, totalSteps, label)}
            <h2 class="fn-card-title">${title}</h2>
            <div class="fn-card-body">${bodyHTML}</div>
            ${previewHTML}
        </div>
    `;
}

/**
 * Build the spatial-attention instruction pages + 1 spatial warm-up trial.
 */
function createSpatialIntroAndWarmup(settings, touchMode, stimulusSet, requestedStimulusMode, instanceId) {
    const creatures = getCreatures(stimulusSet);
    const interval = Number(settings.spatial_task_interval);
    const cadencePhrase = interval === 0
        ? 'before each catch'
        : `every ${interval + 1} catches`;

    const flashPreview = renderFishingStageHTML({
        phase: 'spatial_only',
        subphase: 'flash',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 0,
        totalTrialsCompleted: 0,
        maxTrials: settings.n_trials,
        spatialPositions: {
            1: { x: -0.05, y: 0.45 },
            2: { x: -0.58, y: 0.05 },
            3: { x: 0.46, y: -0.35 }
        },
        showFlashCreatures: true,
        hideNetBar: true
    });

    const recallPreview = renderFishingStageHTML({
        phase: 'spatial_only',
        subphase: 'recall',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 0,
        totalTrialsCompleted: 0,
        maxTrials: settings.n_trials,
        probeCreatureId: 1,
        probeStep: 1,
        probeTotal: 3,
        hideNetBar: true
    });

    const introPages = {
        type: jsPsychInstructions,
        css_classes: ['fn-instructions-host'],
        show_clickable_nav: true,
        allow_keys: () => Boolean(window.simulating),
        allow_backward: () => !window.simulating,
        pages: [
            makePageHTML({
                stepIndex: 0,
                totalSteps: 3,
                title: 'Welcome to the Fishing Net game',
                bodyHTML: `<p>You are the captain of a submarine trying to fill as many fishing nets with seafood as possible within <strong>${settings.n_trials} catches</strong>.</p>
                    <p>Before you start fishing, let's look at a quick visual check that appears ${cadencePhrase}.</p>`
            }),
            makePageHTML({
                stepIndex: 1,
                totalSteps: 3,
                title: 'Step 1: Spot the creatures',
                bodyHTML: `<p>When you press <strong>Go</strong>, the three creatures (${creatures[1].label.toLowerCase()}, ${creatures[2].label.toLowerCase()}, and ${creatures[3].label.toLowerCase()}) will briefly flash in your submarine window for half a second.</p>`,
                previewHTML: flashPreview
            }),
            makePageHTML({
                stepIndex: 2,
                totalSteps: 3,
                title: 'Step 2: Mark where each appeared',
                bodyHTML: `<p>Next, each creature will appear one at a time in the top-left corner. ${touchMode ? 'Tap' : 'Click'} where you saw it flash on the screen.</p>
                    <p>Your spotting accuracy is an attention check and <strong>does not affect your fishing offers or bonus</strong>. Click <strong>Next</strong> to try one quick warm-up.</p>`,
                previewHTML: recallPreview
            })
        ],
        data: { trialphase: `${settings.task_name}_instruction` }
    };

    const warmupRow = FISHING_NET_PRACTICE.spatial_warmup[0];
    const warmupTrial = {
        type: jsPsychFishingNet,
        phase: 'spatial_only',
        stimulus_set: stimulusSet,
        is_practice: true,
        block: 0,
        trial_in_block: 1,
        total_trial_number: 0,
        total_trials_completed: 0,
        max_trials: settings.n_trials,
        blocks_completed: 0,
        fish_x: warmupRow.fish_x,
        fish_y: warmupRow.fish_y,
        octopus_x: warmupRow.octopus_x,
        octopus_y: warmupRow.octopus_y,
        crab_x: warmupRow.crab_x,
        crab_y: warmupRow.crab_y,
        include_spatial: true,
        data: {
            trialphase: `${settings.task_name}_practice_spatial`,
            stimulus_set: stimulusSet,
            stimulus_set_mode: requestedStimulusMode,
            ...(instanceId ? { fn_instance_id: instanceId } : {})
        },
        on_finish: (data) => {
            data.stimulus_set = stimulusSet;
            data.stimulus_set_mode = requestedStimulusMode;
        }
    };

    return [introPages, warmupTrial];
}

/**
 * Build the main fishing-rule instruction pages using live HTML/CSS/SVG previews.
 */
function createMainInstructionPages(settings, touchMode, spatialEnabled, stimulusSet) {
    const creatures = getCreatures(stimulusSet);
    const sampleOptions = getOrderedOptions({
        fish_val: 6,
        octopus_val: 11,
        crab_val: 8,
        fish_choice_height: 0.4,
        oct_choice_height: 0.1,
        crab_choice_height: -0.2
    }, stimulusSet);

    const offerPreview = renderFishingStageHTML({
        phase: 'trial',
        subphase: 'decision',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 2,
        totalTrialsCompleted: 14,
        maxTrials: settings.n_trials,
        goalSize: 40,
        bucketItem: 2,
        bucketContents: 18,
        options: sampleOptions
    });

    const negativeOptions = getOrderedOptions({
        crab_val: 7,
        octopus_val: -4,
        fish_val: 10,
        crab_choice_height: 0.4,
        oct_choice_height: 0.1,
        fish_choice_height: -0.2
    }, stimulusSet);

    const negativePreview = renderFishingStageHTML({
        phase: 'trial',
        subphase: 'decision',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 2,
        totalTrialsCompleted: 15,
        maxTrials: settings.n_trials,
        goalSize: 40,
        bucketItem: 2,
        bucketContents: 18,
        options: negativeOptions
    });

    const hudPreview = renderFishingStageHTML({
        phase: 'trial',
        subphase: 'decision',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 5,
        totalTrialsCompleted: Math.min(36, Math.max(1, settings.n_trials - 10)),
        maxTrials: settings.n_trials,
        goalSize: 34,
        bucketItem: 3,
        bucketContents: 16,
        options: sampleOptions
    });

    const controlsText = touchMode
        ? 'Tap a creature (or its bar) to catch it.'
        : 'Click a creature (or its bar) to catch it.';

    const pages = [];
    if (!spatialEnabled) {
        pages.push({
            title: 'Welcome to the Fishing Net game',
            bodyHTML: `<p>You are the captain of a submarine trying to fill as many fishing nets with seafood as possible within <strong>${settings.n_trials} catches</strong>.</p>
                <p>Each full net earns you a money bag toward your bonus payment.</p>`,
            previewHTML: ''
        });
    }

    pages.push(
        {
            title: 'Catching seafood to fill your net',
            bodyHTML: `<p>On each turn, three creatures appear with bars showing how much you can add to your net. The bar at the bottom shows how full your net is and its target size.</p>
                <p>${controlsText}</p>`,
            previewHTML: offerPreview
        },
        {
            title: 'One creature type at a time',
            bodyHTML: `<p>Your net can only hold <strong>one type of creature</strong> at once. Here, the net currently contains ${creatures[2].plural}.</p>
                <p>If you switch to catching ${creatures[1].plural} or ${creatures[3].plural} instead, you will <strong>forfeit everything currently in your net</strong> and start filling it fresh with the new creature.</p>
                <p>Even so, switching is sometimes faster when another creature offers a much larger catch!</p>`,
            previewHTML: offerPreview
        },
        {
            title: 'Red bars subtract from your net',
            bodyHTML: `<p>Green bars add seafood to your net. Sometimes a bar turns <strong style="color:#be123c;">red</strong>—if you keep catching that creature, you will <strong>lose that red amount</strong> from your net (down to empty).</p>
                <p>Amounts change gradually from turn to turn, with occasional sudden jumps up or down.</p>`,
            previewHTML: negativePreview
        },
        {
            title: 'Limited catches & earning nets',
            bodyHTML: `<p>The top-right counter shows how many <strong>nets you have filled</strong> (money bag) and how many <strong>catches you have left</strong> out of ${settings.n_trials}.</p>
                <p>Fill as many nets as you can before your catches run out. Next, you'll play a short practice round!</p>`,
            previewHTML: hudPreview
        }
    );

    const total = pages.length;
    return {
        type: jsPsychInstructions,
        css_classes: ['fn-instructions-host'],
        show_clickable_nav: true,
        allow_keys: () => Boolean(window.simulating),
        allow_backward: () => !window.simulating,
        pages: pages.map((p, idx) => makePageHTML({
            stepIndex: idx,
            totalSteps: total,
            title: p.title,
            bodyHTML: p.bodyHTML,
            previewHTML: p.previewHTML
        })),
        data: { trialphase: `${settings.task_name}_instruction` }
    };
}

/**
 * Practice blocks: all 3 original practice nets (goal sizes 59, 39, 15),
 * capped at settings.n_practice_trials (default 12).
 */
function createCompactPracticeTimeline(settings, stimulusSet, requestedStimulusMode, instanceId) {
    const maxPracticeTrials = settings.n_practice_trials ?? 12;
    const practiceBlocks = FISHING_NET_PRACTICE.blocks.map((blk, i) => ({
        block: i + 1,
        goal_size: blk.goal_size,
        trials: blk.trials
    }));

    const state = {
        totalTrials: 0,
        netsCompleted: 0,
        blockStates: practiceBlocks.map(() => ({
            bucketItem: 0,
            bucketContents: 0,
            trialsInvested: 0,
            completed: false
        }))
    };

    const timeline = [
        {
            type: jsPsychCallFunction,
            func: () => {
                state.totalTrials = 0;
                state.netsCompleted = 0;
                state.blockStates.forEach((bs) => {
                    bs.bucketItem = 0;
                    bs.bucketContents = 0;
                    bs.trialsInvested = 0;
                    bs.completed = false;
                });
            },
            data: {
                trialphase: `${settings.task_name}_practice_reset`,
                ...(instanceId ? { fn_instance_id: instanceId } : {})
            }
        }
    ];

    practiceBlocks.forEach((pBlock, bIdx) => {
        const blockIdx = bIdx;
        const startNode = {
            timeline: [
                {
                    type: jsPsychFishingNet,
                    phase: 'start_block',
                    stimulus_set: stimulusSet,
                    is_practice: true,
                    block: pBlock.block,
                    trial_in_block: 0,
                    total_trial_number: 0,
                    total_trials_completed: () => state.totalTrials,
                    max_trials: maxPracticeTrials,
                    blocks_completed: () => state.netsCompleted,
                    goal_size: pBlock.goal_size,
                    button_label: 'Start practice fishing',
                    data: {
                        trialphase: `${settings.task_name}_practice_start_block`,
                        stimulus_set: stimulusSet,
                        stimulus_set_mode: requestedStimulusMode,
                        ...(instanceId ? { fn_instance_id: instanceId } : {})
                    },
                    on_finish: (data) => {
                        data.stimulus_set = stimulusSet;
                        data.stimulus_set_mode = requestedStimulusMode;
                    }
                }
            ],
            conditional_function: () => state.totalTrials < maxPracticeTrials
        };

        const trialNodes = pBlock.trials.slice(0, maxPracticeTrials).map((row, rIdx) => ({
            timeline: [
                {
                    type: jsPsychFishingNet,
                    phase: 'trial',
                    stimulus_set: stimulusSet,
                    is_practice: true,
                    block: pBlock.block,
                    trial_in_block: rIdx + 1,
                    total_trial_number: () => state.totalTrials + 1,
                    total_trials_completed: () => state.totalTrials,
                    max_trials: maxPracticeTrials,
                    blocks_completed: () => state.netsCompleted,
                    goal_size: pBlock.goal_size,
                    prior_bucket_item: () => state.blockStates[blockIdx].bucketItem,
                    prior_bucket_contents: () => state.blockStates[blockIdx].bucketContents,
                    prior_trials_invested: () => state.blockStates[blockIdx].trialsInvested,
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
                    include_spatial: () => shouldRunSpatialTask(state.totalTrials, settings.spatial_task_interval),
                    data: {
                        trialphase: `${settings.task_name}_practice_trial`,
                        stimulus_set: stimulusSet,
                        stimulus_set_mode: requestedStimulusMode,
                        ...(instanceId ? { fn_instance_id: instanceId } : {})
                    },
                    on_finish: (data) => {
                        data.stimulus_set = stimulusSet;
                        data.stimulus_set_mode = requestedStimulusMode;
                        state.totalTrials += 1;
                        const bs = state.blockStates[blockIdx];
                        if (data.choice !== null) {
                            bs.bucketItem = data.bucket_item;
                            bs.bucketContents = data.bucket_contents;
                            bs.trialsInvested = data.trials_invested;
                            if (data.net_completed) {
                                bs.completed = true;
                                state.netsCompleted += 1;
                            }
                        }
                    }
                }
            ],
            conditional_function: () => state.totalTrials < maxPracticeTrials && !state.blockStates[blockIdx].completed
        }));

        const finishNode = {
            timeline: [
                {
                    type: jsPsychFishingNet,
                    phase: 'finish_block',
                    stimulus_set: stimulusSet,
                    is_practice: true,
                    block: pBlock.block,
                    trial_in_block: 0,
                    total_trial_number: () => state.totalTrials,
                    total_trials_completed: () => state.totalTrials,
                    max_trials: maxPracticeTrials,
                    blocks_completed: () => state.netsCompleted,
                    goal_size: pBlock.goal_size,
                    prior_bucket_item: () => state.blockStates[blockIdx].bucketItem,
                    button_label: bIdx === practiceBlocks.length - 1 ? 'Continue to quick quiz' : 'Next practice net',
                    data: {
                        trialphase: `${settings.task_name}_practice_finish_block`,
                        stimulus_set: stimulusSet,
                        stimulus_set_mode: requestedStimulusMode,
                        ...(instanceId ? { fn_instance_id: instanceId } : {})
                    },
                    on_finish: (data) => {
                        data.stimulus_set = stimulusSet;
                        data.stimulus_set_mode = requestedStimulusMode;
                    }
                }
            ],
            conditional_function: () => state.blockStates[blockIdx].completed
        };

        timeline.push(startNode, ...trialNodes, finishNode);
    });

    return timeline;
}

/**
 * 4 one-per-screen comprehension questions with live HTML/CSS/SVG previews,
 * targeted explanations on error, and retry/restart loop.
 */
function createComprehensionQuizTimeline(settings, touchMode, stimulusSet) {
    const creatures = getCreatures(stimulusSet);
    const remainingDemo = Math.max(1, settings.n_trials - 36);

    const scenarioOptions = getOrderedOptions({
        fish_val: 5,
        octopus_val: 11,
        crab_val: -4,
        fish_choice_height: 0.4,
        oct_choice_height: 0.1,
        crab_choice_height: -0.2
    }, stimulusSet);

    const q12Preview = renderFishingStageHTML({
        phase: 'trial',
        subphase: 'decision',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 3,
        totalTrialsCompleted: 18,
        maxTrials: settings.n_trials,
        goalSize: 42,
        bucketItem: 3, // Third creature currently in net
        bucketContents: 20,
        options: scenarioOptions
    });

    const q4Preview = renderFishingStageHTML({
        phase: 'trial',
        subphase: 'decision',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        blocksCompleted: 8,
        totalTrialsCompleted: settings.n_trials - remainingDemo,
        maxTrials: settings.n_trials,
        goalSize: 46,
        bucketItem: 3,
        bucketContents: 19,
        options: scenarioOptions
    });

    const questions = [
        {
            name: 'q1_negative_bar',
            prompt: `If you keep catching <strong>${creatures[3].plural}</strong> in this example, what will happen?`,
            previewHTML: q12Preview,
            options: [
                `The red amount next to the ${creatures[3].label.toLowerCase()} will be added to your net.`,
                'Your net will empty completely.',
                `The red amount next to the ${creatures[3].label.toLowerCase()} will be subtracted from your net.`
            ],
            correctIndex: 2,
            explanation: 'A red bar means a negative amount. Catching the same creature when its bar is red subtracts that red amount from your net.'
        },
        {
            name: 'q2_switch_forfeit',
            prompt: `If you choose to catch <strong>${creatures[2].plural}</strong> instead of ${creatures[3].plural} here, what will happen?`,
            previewHTML: q12Preview,
            options: [
                `The ${creatures[2].label.toLowerCase()} amount will be added on top of the ${creatures[3].plural} in your net.`,
                `You will lose the ${creatures[3].plural} currently in your net and start fresh with the ${creatures[2].label.toLowerCase()} amount.`,
                'Nothing in your net will change.'
            ],
            correctIndex: 1,
            explanation: 'Your net can only hold one creature type at a time. Switching empties your previous progress and starts filling the net with the new creature.'
        },
        {
            name: 'q3_strategy',
            prompt: 'Once you start filling a net with one creature, should you always keep catching that same creature?',
            previewHTML: '',
            options: [
                'True — once you start collecting a creature, you should never switch.',
                'False — you should always pick whichever creature has the tallest green bar.',
                'False — it depends on the situation; sometimes switching helps you fill the net faster.'
            ],
            correctIndex: 2,
            explanation: 'Sometimes it is faster to switch if your current creature shrinks or turns red while another offers a much bigger catch, though late in a net sticking is often faster.'
        },
        {
            name: 'q4_remaining_catches',
            prompt: `Look at the top-right counter showing <strong>${remainingDemo}/${settings.n_trials}</strong>. What does that number tell you?`,
            previewHTML: q4Preview,
            options: [
                `You have ${remainingDemo} catches left.`,
                `You have caught ${remainingDemo} creatures so far.`,
                `You have filled ${remainingDemo} nets.`
            ],
            correctIndex: 0,
            explanation: `The fraction ${remainingDemo}/${settings.n_trials} shows how many catches remain out of ${settings.n_trials} total.`
        }
    ];

    const maxFails = Number(settings.max_instruction_fails ?? window.max_instruction_fails ?? 3);
    const getFailCount = () => jsPsych.data.get().last(1).select(`${settings.task_name}_instruction_fail`).values[0] || 0;
    const hasExceededMaxFails = () => window.context !== 'relmed' && getFailCount() >= maxFails;

    const quizResults = {
        answers: new Array(questions.length).fill(null),
        allCorrect: false,
        restartRequested: false
    };

    const questionTrials = questions.map((q, qIdx) => ({
        type: jsPsychHtmlButtonResponse,
        css_classes: ['fn-card', 'fn-quiz-card'],
        stimulus: () => {
            const failCount = getFailCount();
            const warnBanner = (window.context !== 'relmed' && failCount >= (maxFails - 1))
                ? `<div class="fn-feedback-box">Please read carefully — this is your final attempt before the task ends.</div>`
                : '';
            return `
                <div class="fn-page-inner">
                    ${makeProgressHeader(qIdx, questions.length, `Question ${qIdx + 1} of ${questions.length}`)}
                    ${warnBanner}
                    <div class="fn-card-body"><p><strong>${q.prompt}</strong></p></div>
                    ${q.previewHTML}
                </div>
            `;
        },
        choices: q.options,
        button_html: (choice) => `<button type="button" class="fn-quiz-choice">${choice}</button>`,
        data: {
            trialphase: `${settings.task_name}_quiz_question`,
            quiz_question: q.name,
            correct_index: q.correctIndex
        },
        simulation_options: {
            data: { response: q.correctIndex }
        },
        on_finish: (data) => {
            quizResults.answers[qIdx] = data.response;
            data.correct = data.response === q.correctIndex;
            if (qIdx === questions.length - 1) {
                quizResults.allCorrect = quizResults.answers.every((ans, i) => ans === questions[i].correctIndex);
                if (!quizResults.allCorrect) {
                    const prevFails = getFailCount();
                    jsPsych.data.addProperties({
                        [`${settings.task_name}_instruction_fail`]: prevFails + 1
                    });
                }
            }
        }
    }));

    const reviewWrongTrial = {
        timeline: [
            {
                type: jsPsychHtmlButtonResponse,
                css_classes: ['fn-card', 'fn-quiz-card'],
                stimulus: () => {
                    const wrongItems = questions
                        .filter((q, i) => quizResults.answers[i] !== q.correctIndex)
                        .map((q) => `
                            <div class="fn-feedback-box">
                                <p><strong>Question:</strong> ${q.prompt}</p>
                                <p><strong>Correct answer:</strong> ${q.options[q.correctIndex]}</p>
                                <p>${q.explanation}</p>
                            </div>
                        `).join('');
                    return `
                        <div class="fn-page-inner">
                            <h2 class="fn-card-title">Let's review those questions</h2>
                            <div class="fn-card-body"><p>A couple of answers weren't quite right. Review the explanations below, then choose whether to retry the quiz or re-read the instructions.</p></div>
                            ${wrongItems}
                        </div>
                    `;
                },
                choices: ['Retry quiz', 'Review instructions'],
                button_html: (choice, idx) => `<button type="button" class="fn-btn ${idx === 0 ? 'fn-btn-primary' : 'fn-btn-secondary'}">${choice}</button>`,
                data: { trialphase: `${settings.task_name}_quiz_review` },
                simulation_options: {
                    data: { response: 0 }
                },
                on_finish: (data) => {
                    quizResults.restartRequested = data.response === 1;
                }
            }
        ],
        conditional_function: () => !quizResults.allCorrect && !hasExceededMaxFails()
    };

    const kickOutTrial = createInstructionsKickOut(settings.task_name, maxFails);
    const quizAndReview = kickOutTrial
        ? [...questionTrials, reviewWrongTrial, kickOutTrial]
        : [...questionTrials, reviewWrongTrial];

    return {
        quizLoop: {
            timeline: quizAndReview,
            loop_function: () => {
                if (quizResults.allCorrect || quizResults.restartRequested || hasExceededMaxFails()) {
                    return false;
                }
                return true;
            }
        },
        wasRestartRequested: () => !quizResults.allCorrect && quizResults.restartRequested && !hasExceededMaxFails(),
        wasAllCorrect: () => quizResults.allCorrect,
        hasExceededMaxFails
    };
}

/**
 * Assemble the complete Fishing Net instructions + compact practice + comprehension quiz timeline.
 *
 * @param {Object} settings
 * @param {string|null} [instanceId=null]
 * @returns {Array}
 */
export function fishingNetInstructions(settings, instanceId = null) {
    const touchCapable = (navigator.maxTouchPoints || 0) > 0;
    const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const touchMode = touchCapable && !finePointer;
    const spatialEnabled = isSpatialEnabled(settings);
    const requestedStimulusMode = String(settings.stimulus_set ?? 'set_1');
    const stimulusSet = resolveFishingNetStimulusSet(settings, settings.session ?? window.session);

    const introParts = [];
    if (spatialEnabled) {
        introParts.push(...createSpatialIntroAndWarmup(settings, touchMode, stimulusSet, requestedStimulusMode, instanceId));
    }
    introParts.push(createMainInstructionPages(settings, touchMode, spatialEnabled, stimulusSet));
    introParts.push(...createCompactPracticeTimeline(settings, stimulusSet, requestedStimulusMode, instanceId));

    const { quizLoop, wasRestartRequested, wasAllCorrect, hasExceededMaxFails } = createComprehensionQuizTimeline(settings, touchMode, stimulusSet);

    const instructionsAndQuizLoop = {
        timeline: [...introParts, quizLoop],
        on_timeline_start: () => {
            const existingFails = jsPsych.data.get().last(1).select(`${settings.task_name}_instruction_fail`).values[0];
            if (existingFails === undefined) {
                jsPsych.data.addProperties({
                    [`${settings.task_name}_instruction_fail`]: 0
                });
                updateState(`${settings.task_name}_instructions_start`);
            }
        },
        loop_function: () => !wasAllCorrect() && wasRestartRequested()
    };

    const readyScreen = {
        timeline: [
            {
                type: jsPsychHtmlButtonResponse,
                css_classes: ['fn-card', 'fn-quiz-card'],
                stimulus: `
                    <div class="fn-page-inner">
                        <h2 class="fn-card-title">Ready to start fishing!</h2>
                        <div class="fn-card-body">
                            <p>You're ready for the real game. You will have <strong>${settings.n_trials} catches</strong> in total to fill as many nets as you can.</p>
                            ${spatialEnabled ? '<p>Remember: spotting where creatures flash is an attention check and does not affect your fishing offers or net bonus.</p>' : ''}
                            ${settings.enforce_response_deadline ? '<p>Please respond promptly on each step — if you take too long, a reminder will appear and the game will move on.</p>' : ''}
                        </div>
                    </div>
                `,
                choices: ['Start game'],
                button_html: (choice) => `<button type="button" class="fn-btn fn-btn-primary">${choice}</button>`,
                data: {
                    trialphase: `${settings.task_name}_ready`,
                    ...(instanceId ? { fn_instance_id: instanceId } : {})
                },
                simulation_options: {
                    data: { response: 0 }
                },
                on_finish: () => {
                    jsPsych.data.addProperties({
                        [`${settings.task_name}_n_warnings`]: 0
                    });
                    if (settings.session !== 'screening') {
                        updateState('no_resume_10_minutes');
                    }
                    updateState(`${settings.task_name}_task_start`);
                }
            }
        ],
        conditional_function: () => !hasExceededMaxFails()
    };

    return [instructionsAndQuizLoop, readyScreen];
}
