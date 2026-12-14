/**
 * Fishing Net Task — Instructions, Compact Practice & Comprehension Quiz
 *
 * Examples use the same artwork and catch rules as the task.
 */

import { FISHING_NET_PRACTICE } from './sequences/practice.js';
import {
    CREATURE_SVGS,
    FISHING_NET_DEFAULTS,
    bindScheduleRow,
    getCreatures,
    getOrderedOptions,
    renderFishingStageHTML,
    renderNetStackHTML,
    resolveFishingNetStimulusSet,
    shouldRunSpatialTask,
    stepFishingNetChoice
} from './utils.js';
import { createInstructionsKickOut, updateState } from '@utils/index.js';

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

function instructionPages(settings, pages) {
    return {
        type: jsPsychInstructions,
        css_classes: ['fn-instructions-host'],
        show_clickable_nav: true,
        button_label_previous: 'Back',
        allow_keys: () => Boolean(window.simulating),
        allow_backward: () => !window.simulating,
        pages: pages.map(({ label, title, bodyHTML, previewHTML }, index) => `
            <div class="fn-page-inner">
                ${makeProgressHeader(index, pages.length, label)}
                <div class="fn-instruction-copy">
                    <h2 class="fn-card-title">${title}</h2>
                    <div class="fn-card-body">${bodyHTML}</div>
                </div>
                <div class="fn-example" inert>${previewHTML}</div>
            </div>
        `),
        data: { trialphase: `${settings.task_name}_instruction` }
    };
}

function catchCount(n) {
    return `${n} ${n === 1 ? 'catch' : 'catches'}`;
}

function hasPractice(settings) {
    return (settings.n_practice_trials ?? FISHING_NET_DEFAULTS.n_practice_trials) > 0;
}

function welcomePage(settings, stimulusSet, spatialEnabled) {
    const creatures = Object.values(getCreatures(stimulusSet));
    return {
        label: 'Fishing Net',
        title: `Catch sea creatures to fill <span class="fn-welcome-net">your net ${CREATURE_SVGS.net}</span>`,
        bodyHTML: `<p>${spatialEnabled ? 'From your submarine, spot three creatures. Choose one to catch.' : 'From your submarine, choose one of three creatures to catch.'}</p>
            <p>You have <strong>${catchCount(settings.n_trials)}</strong> to fill as many nets as you can.</p>
            <p>Each full net earns one money bag towards your bonus.</p>`,
        previewHTML: `<div class="fn-lineup">${creatures.map(c => CREATURE_SVGS[c.key]).join('')}</div>`
    };
}

/**
 * Build the spatial-attention instruction pages + 1 spatial warm-up trial.
 */
function createSpatialIntroAndWarmup(settings, touchMode, stimulusSet, requestedStimulusMode, instanceId) {
    const interval = Math.floor(Number(settings.spatial_task_interval));
    const cadence = interval === 0 ? 'Before each catch' : `Once every ${interval + 1} catches`;
    const example = {
        phase: 'spatial_only',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        maxTrials: settings.n_trials,
        hideNetBar: true,
        spatialPositions: {
            1: { x: -0.05, y: 0.35 },
            2: { x: -0.58, y: 0.05 },
            3: { x: 0.46, y: -0.28 }
        }
    };
    const introPages = instructionPages(settings, [
        welcomePage(settings, stimulusSet, true),
        {
            label: 'Finding the creatures',
            title: 'Watch where they flash',
            bodyHTML: `<p>${cadence}, press <strong>Go</strong> when you’re ready.</p>
                <p>All three creatures appear together briefly. Try to remember each spot.</p>`,
            previewHTML: renderFishingStageHTML({ ...example, subphase: 'flash', showFlashCreatures: true })
        },
        {
            label: 'Finding the creatures',
            title: 'Mark each spot',
            bodyHTML: `<p>Look at the picture in the <strong>top left</strong>. ${touchMode ? 'Tap' : 'Click'} where that creature flashed. Do this for all three, in the order shown.</p>
                <p>These answers don’t affect what you can catch or your bonus. Try it once now.</p>`,
            previewHTML: renderFishingStageHTML({ ...example, subphase: 'recall', probeCreatureId: 1 })
        }
    ]);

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
            stimulus_set_mode: requestedStimulusMode,
            ...(instanceId ? { fn_instance_id: instanceId } : {})
        }
    };

    return [introPages, warmupTrial];
}

// Compare both choices from the same net, using the game's own catch rules.
function netComparison(example) {
    const { bucketItem, bucketContents, goalSize, options, stimulusSet } = example;
    const creatures = getCreatures(stimulusSet);
    const offers = Object.fromEntries(options.map(o => [o.id, o.val]));
    const after = (choice) => stepFishingNetChoice({
        priorBucketItem: bucketItem, priorBucketContents: bucketContents,
        goalSize, offers, choice, stimulusSet
    });
    const row = (label, net) => `
        <div class="fn-example-row">
            <span>${label}</span>
            <span class="fn-net-icon-wrap">${renderNetStackHTML(creatures[net.bucketItem].key)}</span>
            <div class="fn-net-target">
                <div class="fn-net-fill fn-net-fill-amber" style="width: ${100 * net.bucketContents / goalSize}%"></div>
            </div>
        </div>`;
    return `<div class="fn-comparison">
        ${row('Your net now', example)}
        ${row(`Catch more ${creatures[bucketItem].plural}`, after(bucketItem))}
        ${row(`Switch to ${creatures[1].plural}`, after(1))}
    </div>`;
}

function createMainInstructionPages(settings, touchMode, spatialEnabled, stimulusSet) {
    const creatures = getCreatures(stimulusSet);
    const current = creatures[2].plural;
    const offers = { fish_val: 12, octopus_val: 6, crab_val: 8 };
    const example = {
        phase: 'trial',
        subphase: 'decision',
        stimulusSet,
        isPreview: true,
        compactPreview: true,
        touchMode,
        maxTrials: settings.n_trials,
        totalTrialsCompleted: Math.min(3, settings.n_trials - 1),
        goalSize: 40,
        bucketItem: 2,
        bucketContents: 18,
        options: getOrderedOptions(offers, stimulusSet)
    };
    const used = Math.min(6, Math.ceil(settings.n_trials / 3));
    const remaining = settings.n_trials - used;
    const pages = [];
    if (!spatialEnabled) pages.push(welcomePage(settings, stimulusSet, false));

    pages.push(
        {
            label: 'Fishing',
            title: 'Choose one creature',
            bodyHTML: `<p>${touchMode ? 'Tap' : 'Click'} a creature or its bar. A <strong>longer green bar</strong> means a bigger catch.</p>
                <p>The picture at the bottom shows what’s in your net. The blue bar shows how full it is.</p>`,
            previewHTML: renderFishingStageHTML(example)
        },
        {
            label: 'Fishing',
            title: 'One kind at a time',
            bodyHTML: `<p>Your net holds <strong>one kind of creature</strong>. Here, catching more ${current} adds to your net.</p>
                <p>If you switch to ${creatures[1].plural}, you let all the ${current} go. Only the new catch goes in.</p>
                <p>Sometimes switching fills the net faster.</p>`,
            previewHTML: netComparison(example)
        },
        {
            label: 'Fishing',
            title: 'A red bar means a loss',
            bodyHTML: `<p>Bars usually change a little each turn. Sometimes they change a lot.</p>
                <p>Here, choosing ${current} again takes the amount in <strong>red</strong> out of your net. You can’t lose more than you have.</p>`,
            previewHTML: renderFishingStageHTML({
                ...example,
                selectedChoiceId: example.bucketItem,
                options: getOrderedOptions({ ...offers, octopus_val: -6 }, stimulusSet)
            })
        },
        {
            label: 'Fishing',
            title: 'How many catches are left?',
            bodyHTML: `<p>At the top right, <strong>${remaining}/${settings.n_trials}</strong> means <strong>${catchCount(remaining)} left</strong>. At zero, the game ends.</p>
                <p>The bag counts full nets. At each new fishing spot, the net size and the bars can change.</p>
                <p>${hasPractice(settings) ? 'Next, practise at your own pace. Then answer four questions.' : 'Next, answer four questions.'}</p>`,
            previewHTML: renderFishingStageHTML({
                ...example,
                phase: 'finish_block',
                subphase: 'finish_block',
                blocksCompleted: 1,
                totalTrialsCompleted: used
            })
        }
    );
    return instructionPages(settings, pages);
}

/**
 * Practice blocks: all 3 original practice nets (goal sizes 59, 39, 15),
 * capped at settings.n_practice_trials (default 12).
 */
function createCompactPracticeTimeline(settings, stimulusSet, requestedStimulusMode, instanceId) {
    const maxPracticeTrials = settings.n_practice_trials ?? FISHING_NET_DEFAULTS.n_practice_trials;
    const practiceBlocks = FISHING_NET_PRACTICE.blocks.map((blk, i) => ({
        block: i + 1,
        goal_size: blk.goal_size,
        trials: blk.trials
    }));

    const state = {
        blockIdx: 0,
        rowIdx: 0,
        totalTrials: 0,
        netsCompleted: 0,
        bucketItem: 0,
        bucketContents: 0,
        trialsInvested: 0,
        completed: false
    };

    const curBlock = () => practiceBlocks[state.blockIdx];
    const curRow = () => curBlock().trials[state.rowIdx];
    const sharedMeta = instanceId ? { fn_instance_id: instanceId } : {};

    const resetNode = {
        type: jsPsychCallFunction,
        func: () => {
            state.blockIdx = 0;
            state.rowIdx = 0;
            state.totalTrials = 0;
            state.netsCompleted = 0;
            state.bucketItem = 0;
            state.bucketContents = 0;
            state.trialsInvested = 0;
            state.completed = false;
        },
        data: {
            trialphase: `${settings.task_name}_practice_reset`,
            ...sharedMeta
        }
    };

    const startNode = {
        timeline: [
            {
                type: jsPsychFishingNet,
                phase: 'start_block',
                stimulus_set: stimulusSet,
                is_practice: true,
                block: () => curBlock().block,
                trial_in_block: 0,
                total_trial_number: 0,
                total_trials_completed: () => state.totalTrials,
                max_trials: maxPracticeTrials,
                blocks_completed: () => state.netsCompleted,
                goal_size: () => curBlock().goal_size,
                button_label: 'Start practice fishing',
                data: {
                    trialphase: `${settings.task_name}_practice_start_block`,
                    stimulus_set_mode: requestedStimulusMode,
                    ...sharedMeta
                },
                on_start: () => {
                    state.bucketItem = 0;
                    state.bucketContents = 0;
                    state.trialsInvested = 0;
                    state.completed = false;
                }
            }
        ],
        conditional_function: () => state.totalTrials < maxPracticeTrials
    };

    const trialLoopNode = {
        timeline: [
            {
                type: jsPsychFishingNet,
                phase: 'trial',
                stimulus_set: stimulusSet,
                is_practice: true,
                ...bindScheduleRow(curBlock, curRow),
                total_trial_number: () => state.totalTrials + 1,
                total_trials_completed: () => state.totalTrials,
                max_trials: maxPracticeTrials,
                blocks_completed: () => state.netsCompleted,
                prior_bucket_item: () => state.bucketItem,
                prior_bucket_contents: () => state.bucketContents,
                prior_trials_invested: () => state.trialsInvested,
                include_spatial: () => shouldRunSpatialTask(state.totalTrials, settings.spatial_task_interval),
                data: {
                    trialphase: `${settings.task_name}_practice_trial`,
                    stimulus_set_mode: requestedStimulusMode,
                    ...sharedMeta
                },
                on_finish: (data) => {
                    state.totalTrials += 1;
                    state.rowIdx += 1;
                    if (data.choice !== null) {
                        state.bucketItem = data.bucket_item;
                        state.bucketContents = data.bucket_contents;
                        state.trialsInvested = data.trials_invested;
                        if (data.net_completed) {
                            state.completed = true;
                            state.netsCompleted += 1;
                        }
                    }
                }
            }
        ],
        conditional_function: () => state.totalTrials < maxPracticeTrials && state.rowIdx < curBlock().trials.length,
        loop_function: () => state.totalTrials < maxPracticeTrials && !state.completed && state.rowIdx < curBlock().trials.length
    };

    const finishNode = {
        timeline: [
            {
                type: jsPsychFishingNet,
                phase: 'finish_block',
                stimulus_set: stimulusSet,
                is_practice: true,
                block: () => curBlock().block,
                trial_in_block: 0,
                total_trial_number: () => state.totalTrials,
                total_trials_completed: () => state.totalTrials,
                max_trials: maxPracticeTrials,
                blocks_completed: () => state.netsCompleted,
                goal_size: () => curBlock().goal_size,
                prior_bucket_item: () => state.bucketItem,
                button_label: () => (state.totalTrials >= maxPracticeTrials || state.blockIdx >= practiceBlocks.length - 1
                    ? 'Continue to quiz' : 'Next practice net'),
                data: {
                    trialphase: `${settings.task_name}_practice_finish_block`,
                    stimulus_set_mode: requestedStimulusMode,
                    ...sharedMeta
                }
            }
        ],
        conditional_function: () => state.completed
    };

    const practiceBlocksLoop = {
        timeline: [startNode, trialLoopNode, finishNode],
        conditional_function: () => maxPracticeTrials > 0 && practiceBlocks.length > 0,
        loop_function: () => {
            state.blockIdx += 1;
            state.rowIdx = 0;
            state.completed = false;
            return state.totalTrials < maxPracticeTrials && state.blockIdx < practiceBlocks.length;
        }
    };

    return [resetNode, practiceBlocksLoop];
}

/**
 * 4 one-per-screen comprehension questions with live HTML/CSS/SVG previews,
 * targeted explanations on error, and retry/restart loop.
 */
function createComprehensionQuizTimeline(settings, touchMode, stimulusSet) {
    const creatures = getCreatures(stimulusSet);
    // Keep "used" and "left" distinct even in short runs.
    const usedDemo = Math.min(36, Math.floor((settings.n_trials - 1) / 2));
    const remainingDemo = settings.n_trials - usedDemo;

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
        blocksCompleted: settings.n_trials > 18 ? 3 : 0,
        totalTrialsCompleted: Math.min(18, settings.n_trials - 1),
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
        blocksCompleted: Math.min(8, Math.floor(usedDemo / 4)),
        totalTrialsCompleted: usedDemo,
        maxTrials: settings.n_trials,
        goalSize: 46,
        bucketItem: 3,
        bucketContents: 19,
        options: scenarioOptions
    });

    const current = creatures[3].plural;
    const other = creatures[2].plural;
    const questions = [
        {
            name: 'q1_negative_bar',
            prompt: `What happens if you choose ${current} again here?`,
            previewHTML: q12Preview,
            options: [
                'I gain the amount in red.',
                'I lose everything in my net.',
                'I lose the amount in red.'
            ],
            correctIndex: 2,
            explanation: `You lose the amount in red. Here you’d still have some ${current} left.`
        },
        {
            name: 'q2_switch_forfeit',
            prompt: `What happens if you switch from ${current} to ${other} here?`,
            previewHTML: q12Preview,
            options: [
                `I keep the ${current} and add the ${other}.`,
                `I let the ${current} go and start with just the ${other}.`,
                'My net stays the same.'
            ],
            correctIndex: 1,
            explanation: `Switching lets all the ${current} go. Only the new ${other} go into the net.`
        },
        {
            name: 'q3_strategy',
            prompt: 'Which choice fills a net faster?',
            previewHTML: '',
            options: [
                'It’s always faster to keep catching the same creature.',
                'It’s always faster to pick the longest green bar.',
                'It depends. Sometimes switching is faster.'
            ],
            correctIndex: 2,
            explanation: 'Sometimes switching is faster. A bigger catch can make up for what you let go.'
        },
        {
            name: 'q4_remaining_catches',
            prompt: `What does ${remainingDemo}/${settings.n_trials} in the top right mean?`,
            previewHTML: q4Preview,
            options: [
                `I have ${catchCount(remainingDemo)} left.`,
                `I’ve used ${catchCount(remainingDemo)}.`,
                `I’ve filled ${remainingDemo} ${remainingDemo === 1 ? 'net' : 'nets'}.`
            ],
            correctIndex: 0,
            explanation: `${remainingDemo}/${settings.n_trials} means you have ${catchCount(remainingDemo)} left. The money bag counts full nets.`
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
        css_classes: ['fn-card', 'fn-quiz-card', 'fn-quiz-question'],
        stimulus: () => {
            const failCount = getFailCount();
            const warnBanner = (window.context !== 'relmed' && failCount >= (maxFails - 1))
                ? `<div class="fn-feedback-box">Last try before the task ends</div>`
                : '';
            return `
                <div class="fn-page-inner">
                    ${makeProgressHeader(qIdx, questions.length, `Question ${qIdx + 1} of ${questions.length}`)}
                    ${warnBanner}
                    <div class="fn-card-body"><p><strong>${q.prompt}</strong></p></div>
                    ${q.previewHTML ? `<div class="fn-example" inert>${q.previewHTML}</div>` : ''}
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
                css_classes: ['fn-card', 'fn-quiz-card', 'fn-quiz-review'],
                stimulus: () => {
                    const wrongItems = questions
                        .map((q, i) => quizResults.answers[i] === q.correctIndex ? '' :
                            `<p><strong>Question ${i + 1}</strong> ${q.explanation}</p>`)
                        .join('');
                    return `
                        <div class="fn-page-inner">
                            <h2 class="fn-card-title">Let’s go over the answers</h2>
                            <div class="fn-card-body">${wrongItems}</div>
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
    const spatialEnabled = shouldRunSpatialTask(0, settings.spatial_task_interval);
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
                        <h2 class="fn-card-title">${hasPractice(settings) ? 'Practice complete' : 'Quiz complete'}</h2>
                        <div class="fn-card-body">
                            <p>You got all four questions right. Now try to fill as many nets as you can in <strong>${catchCount(settings.n_trials)}</strong>.</p>
                            <p>${spatialEnabled ? 'Keep marking each spot as accurately as you can. ' : ''}Only full nets count towards your bonus.</p>
                            ${settings.enforce_response_deadline ? '<p>Each response has a time limit. If you miss a fishing choice, you use up one catch. Your net stays the same.</p>' : ''}
                        </div>
                    </div>
                `,
                choices: ['Start main game'],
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
