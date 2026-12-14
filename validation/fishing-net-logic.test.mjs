import assert from 'node:assert/strict';
import fs from 'node:fs';
import module from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

import {
    computeMaxPossibleNets,
    computeSpatialSummary,
    getCreatures,
    getOrderedOptions,
    parseFishingNetResumption,
    renderFishingStageHTML,
    resolveFishingNetSchedule,
    resolveFishingNetStimulusSet,
    shouldRunSpatialTask,
    stepFishingNetChoice
} from '../tasks/fishing-net/utils.js';

function loadScheduleScripts() {
    delete globalThis.FISHING_NET_SEQUENCES;
    const seqDir = path.join(process.cwd(), 'tasks', 'fishing-net', 'sequences');
    for (const key of ['schedule_01', 'schedule_02', 'schedule_03', 'schedule_05']) {
        const code = fs.readFileSync(path.join(seqDir, `${key}.js`), 'utf8');
        vm.runInThisContext(code);
    }
    return globalThis.FISHING_NET_SEQUENCES;
}

test('all 4 verified schedules load with expected block counts, rows, heights, and coordinates', () => {
    assert.equal(fs.existsSync(path.join(process.cwd(), 'tasks', 'fishing-net', 'sequences', 'schedule_04.js')), false);
    const sequences = loadScheduleScripts();
    const expectedCounts = {
        schedule_01: 45,
        schedule_02: 45,
        schedule_03: 45,
        schedule_05: 55
    };

    for (const [key, expectedBlocks] of Object.entries(expectedCounts)) {
        const blocks = sequences[key];
        assert.ok(Array.isArray(blocks), `${key} should be an array`);
        assert.equal(blocks.length, expectedBlocks, `${key} block count`);

        for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];
            assert.equal(b.block, i + 1);
            assert.ok(b.goal_size >= 12 && b.goal_size <= 72, `${key} block ${b.block} goal_size=${b.goal_size}`);
            assert.equal(b.trials.length, 100, `${key} block ${b.block} trial count`);

            for (const row of b.trials) {
                for (const coord of [row.crab_x, row.fish_x, row.octopus_x, row.crab_y, row.fish_y, row.octopus_y]) {
                    assert.ok(coord >= -0.500001 && coord <= 0.500001, `coord out of [-0.5, 0.5]: ${coord}`);
                }
                const heights = [row.fish_choice_height, row.oct_choice_height, row.crab_choice_height].sort((a, b) => a - b);
                assert.deepEqual(heights, [-0.2, 0.1, 0.4]);

                const ordered = getOrderedOptions(row);
                assert.equal(ordered[0].slot, 'top');
                assert.equal(ordered[1].slot, 'middle');
                assert.equal(ordered[2].slot, 'bottom');
                assert.ok(ordered[0].height > ordered[1].height && ordered[1].height > ordered[2].height);
            }
        }
    }
});

test('schedule_03 matches PsychoJS CSVs 1:1 when local PsychoJS folder is present', () => {
    const psychoDir = path.join(process.cwd(), 'tasks', 'fishing-net', 'PsychoJS', 'all_schedules', 'schedule_03');
    if (!fs.existsSync(psychoDir)) {
        return; // PsychoJS is gitignored; skip raw CSV comparison in CI environments without it
    }

    const sequences = loadScheduleScripts();
    const s3 = sequences.schedule_03;

    const outerLines = fs.readFileSync(path.join(psychoDir, 'outer_loop.csv'), 'utf8').trim().split(/\r?\n/);
    assert.equal(s3.length, outerLines.length - 1);

    for (let i = 1; i < outerLines.length; i++) {
        const [blockNoStr, goalSizeStr, blockPath] = outerLines[i].split(',');
        const blockObj = s3[i - 1];
        assert.equal(blockObj.block, Number(blockNoStr));
        assert.equal(blockObj.goal_size, Number(goalSizeStr));

        const blockCsv = fs.readFileSync(path.join(psychoDir, path.basename(blockPath)), 'utf8').trim().split(/\r?\n/);
        const headers = blockCsv[0].split(',');
        assert.equal(blockObj.trials.length, blockCsv.length - 1);

        for (let r = 1; r < blockCsv.length; r++) {
            const cols = blockCsv[r].split(',');
            const rowObj = blockObj.trials[r - 1];
            const csvMap = Object.fromEntries(headers.map((h, idx) => [h, Number(cols[idx])]));
            assert.equal(rowObj.trial, csvMap.test_trial_no);
            for (const col of [
                'crab_val', 'octopus_val', 'fish_val',
                'crab_x', 'fish_x', 'octopus_x',
                'crab_y', 'fish_y', 'octopus_y',
                'fish_choice_height', 'oct_choice_height', 'crab_choice_height'
            ]) {
                assert.equal(rowObj[col], csvMap[col], `mismatch at block ${blockObj.block} row ${r} col ${col}`);
            }
        }
    }
});

test('shouldRunSpatialTask supports every-trial, interval, and disabled settings', () => {
    assert.equal(shouldRunSpatialTask(0, 0), true);
    assert.equal(shouldRunSpatialTask(1, 0), true);
    assert.equal(shouldRunSpatialTask(99, 0), true);

    // interval = 1 -> runs on trial indices 0, 2, 4, ...
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => shouldRunSpatialTask(i, 1)), [true, false, true, false, true, false]);

    // interval = 2 -> runs on trial indices 0, 3, 6, ...
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(i => shouldRunSpatialTask(i, 2)), [true, false, false, true, false, false, true]);

    for (const disabled of [null, undefined, false, -1]) {
        assert.equal(shouldRunSpatialTask(0, disabled), false);
        assert.equal(shouldRunSpatialTask(1, disabled), false);
    }
});

test('stepFishingNetChoice handles first trial, persist, negative floor, switch, and completion', () => {
    // First trial in block: not a switch, even if negative floored to 0
    const first = stepFishingNetChoice({
        priorBucketItem: 0,
        priorBucketContents: 0,
        priorTrialsInvested: 0,
        goalSize: 20,
        offers: { 1: 6.5, 2: -2.0, 3: 4.0 },
        choice: 1
    });
    assert.equal(first.switchTrial, 0);
    assert.equal(first.bucketItem, 1);
    assert.equal(first.bucketContents, 6.5);
    assert.equal(first.trialsInvested, 1);
    assert.equal(first.netCompleted, false);

    // Persist with negative offer larger than accumulated -> floored at 0
    const negFloor = stepFishingNetChoice({
        priorBucketItem: 1,
        priorBucketContents: 5,
        priorTrialsInvested: 2,
        goalSize: 20,
        offers: { 1: -8, 2: 3, 3: 4 },
        choice: 1
    });
    assert.equal(negFloor.switchTrial, 0);
    assert.equal(negFloor.bucketContents, 0);
    assert.equal(negFloor.deltaDisplay, -5);
    assert.equal(negFloor.trialsInvested, 3);

    // Switch forfeits prior contents and resets trialsInvested to 1
    const sw = stepFishingNetChoice({
        priorBucketItem: 1,
        priorBucketContents: 14,
        priorTrialsInvested: 3,
        goalSize: 20,
        offers: { 1: 1, 2: 9, 3: 2 },
        choice: 2
    });
    assert.equal(sw.switchTrial, 1);
    assert.equal(sw.bucketItem, 2);
    assert.equal(sw.bucketContents, 9);
    assert.equal(sw.trialsInvested, 1);

    // An exact fill completes the net. Do not round a near miss up.
    const catchOctopus = (offer) => stepFishingNetChoice({
        priorBucketItem: 2,
        priorBucketContents: 15,
        priorTrialsInvested: 2,
        goalSize: 20,
        offers: { 1: 1, 2: offer, 3: 1 },
        choice: 2
    });
    assert.equal(catchOctopus(4.999999).netCompleted, false);
    assert.equal(catchOctopus(5).netCompleted, true);
    assert.equal(catchOctopus(5.1).netCompleted, true);
});

test('bonus maximum counts exact fills with and without response deadlines', () => {
    const row = { fish_val: 1, octopus_val: 18, crab_val: 2 };
    const blocks = [
        { goal_size: 36, trials: [row, row] },
        { goal_size: 18, trials: [row] }
    ];
    for (const allowTimeout of [false, true]) {
        assert.equal(computeMaxPossibleNets(blocks, 3, allowTimeout), 2);
    }
});

test('a full net announces another fishing spot only if catches remain', () => {
    const finish = totalTrialsCompleted => renderFishingStageHTML({
        phase: 'finish_block',
        maxTrials: 52,
        totalTrialsCompleted,
        blocksCompleted: 5,
        buttonLabel: totalTrialsCompleted === 52 ? 'Finish' : 'Next fishing spot'
    });
    assert.ok(finish(51).includes('Moving to a new fishing spot'));
    const last = finish(52);
    assert.ok(last.includes('Well done, you filled a net!'));
    assert.ok(!last.includes('Moving to a new fishing spot'));
});

test('computeMaxPossibleNets and 100-trial simulation on schedule_03', () => {
    const sequences = loadScheduleScripts();
    const s3 = sequences.schedule_03;

    assert.equal(computeMaxPossibleNets(s3, 100), 17);
    assert.equal(computeMaxPossibleNets(s3, 99, true), 17);
    assert.equal(computeMaxPossibleNets(s3, 100, false), 16);

    // Simulate 100 trials under simple prospective heuristic and ensure exact stop at 100
    let totalTrials = 0;
    let blocksCompleted = 0;
    const maxTrials = 100;

    for (const block of s3) {
        if (totalTrials >= maxTrials) break;
        let bucketItem = 0;
        let bucketContents = 0;
        let trialsInvested = 0;

        for (const row of block.trials) {
            if (totalTrials >= maxTrials) break;
            const offers = { 1: row.fish_val, 2: row.octopus_val, 3: row.crab_val };
            let bestId = 1;
            let bestVal = -Infinity;
            for (const id of [1, 2, 3]) {
                const v = (bucketItem === 0 || id !== bucketItem)
                    ? (offers[id] >= 0 ? offers[id] / block.goal_size : offers[id])
                    : (offers[id] >= 0 ? offers[id] / Math.max(1e-6, block.goal_size - bucketContents) : offers[id] / Math.max(1e-6, bucketContents));
                if (v > bestVal) {
                    bestVal = v;
                    bestId = id;
                }
            }
            const res = stepFishingNetChoice({
                priorBucketItem: bucketItem,
                priorBucketContents: bucketContents,
                priorTrialsInvested: trialsInvested,
                goalSize: block.goal_size,
                offers,
                choice: bestId
            });
            totalTrials += 1;
            bucketItem = res.bucketItem;
            bucketContents = res.bucketContents;
            trialsInvested = res.trialsInvested;
            if (res.netCompleted) {
                blocksCompleted += 1;
                break;
            }
        }
    }

    assert.equal(totalTrials, 100);
    assert.ok(blocksCompleted >= 10 && blocksCompleted <= 16, `expected 10..16 nets, got ${blocksCompleted}`);
});

test('computeSpatialSummary and parseFishingNetResumption behave as specified', () => {
    const probes = [
        { creature: 'fish', creature_id: 1, error: 0.1, rt: 400 },
        { creature: 'octopus', creature_id: 2, error: 0.3, rt: 600 },
        { creature: 'crab', creature_id: 3, error: 0.5, rt: 800 }
    ];

    const first = computeSpatialSummary(probes, 0);
    assert.equal(first.spatial_goal_error, null);
    assert.ok(first.probes.every(p => p.status === 'first_trial'));

    const mid = computeSpatialSummary(probes, 2);
    assert.equal(mid.spatial_goal_error, 0.3);
    assert.equal(mid.spatial_alt_mean_error, 0.3);
    assert.equal(mid.spatial_goal_rt, 600);
    assert.equal(mid.spatial_alt_mean_rt, 600);

    // Timed-out null probes must not dilute valid error/RT averages or turn null into 0
    const withTimeout = computeSpatialSummary([
        { creature: 'fish', creature_id: 1, error: 0.2, rt: 450 },
        { creature: 'octopus', creature_id: 2, error: null, rt: null, timed_out: true },
        { creature: 'crab', creature_id: 3, error: 0.6, rt: 750 }
    ], 2);
    assert.equal(withTimeout.spatial_goal_error, null);
    assert.equal(withTimeout.spatial_goal_rt, null);
    assert.equal(withTimeout.spatial_alt_mean_error, 0.4);
    assert.equal(withTimeout.spatial_alt_mean_rt, 600);

    // Participant-seeded 1-of-4 schedule is deterministic and identical across sessions
    const assigned = new Set();
    for (let i = 1; i <= 50; i++) {
        const s1 = resolveFishingNetSchedule({ sequence: 'participant_random' }, `sub_${i}`);
        const s2 = resolveFishingNetSchedule({ sequence: 'participant_random' }, `sub_${i}`);
        assert.equal(s1, s2);
        assigned.add(s1);
    }
    assert.deepEqual([...assigned].sort(), ['schedule_01', 'schedule_02', 'schedule_03', 'schedule_05']);

    // Session-switched creature sets
    assert.equal(resolveFishingNetStimulusSet({ stimulus_set: 'session' }, 'Session 1'), 'set_1');
    assert.equal(resolveFishingNetStimulusSet({ stimulus_set: 'session' }, 'practice'), 'set_1');
    assert.equal(resolveFishingNetStimulusSet({ stimulus_set: 'session' }, 'Session 2'), 'set_2');
    assert.equal(getCreatures('set_2')[1].key, 'seahorse');
    assert.equal(getOrderedOptions({ fish_val: 5, octopus_val: 8, crab_val: -2 }, 'set_2')[0].key, 'seahorse');

    assert.deepEqual(
        parseFishingNetResumption('fishing_net_block_3_finish_total_21_nets_3'),
        {
            completedBlock: 3,
            trialInBlock: 0,
            totalTrials: 21,
            blocksCompleted: 3,
            bucketItem: 0,
            bucketContents: 0,
            trialsInvested: 0,
            blockFinished: true
        }
    );

    assert.deepEqual(
        parseFishingNetResumption('fishing_net_block_4_trial_2_total_23_nets_3_item_2_contents_14.5_invested_2'),
        {
            completedBlock: 3,
            currentBlock: 4,
            trialInBlock: 2,
            totalTrials: 23,
            blocksCompleted: 3,
            bucketItem: 2,
            bucketContents: 14.5,
            trialsInvested: 2,
            blockFinished: false
        }
    );

    assert.deepEqual(
        parseFishingNetResumption('fishing_net_block_2_trial_5_total_10_nets_1_item_1_contents_1.5e-5_invested_2'),
        {
            completedBlock: 1,
            currentBlock: 2,
            trialInBlock: 5,
            totalTrials: 10,
            blocksCompleted: 1,
            bucketItem: 1,
            bucketContents: 1.5e-5,
            trialsInvested: 2,
            blockFinished: false
        }
    );
});

test('end-to-end createTaskTimeline + jsPsych.simulate covers default 100-trial schedule_03, spatial_task_interval, and resumption', async (t) => {
    // Keep all simulations offline, including Prolific's kick-out submission.
    t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
    const root = process.cwd();
    module.registerHooks({
        resolve(specifier, context, nextResolve) {
            const aliases = {
                '@utils/': path.join(root, 'core', 'utils') + '/',
                '@jspsych/': path.join(root, 'core', 'jspsych') + '/',
                '@tasks/': path.join(root, 'tasks') + '/',
                '@api/': path.join(root, 'api') + '/',
                '@images/': path.join(root, 'assets', 'images') + '/'
            };
            for (const [prefix, target] of Object.entries(aliases)) {
                if (specifier.startsWith(prefix)) {
                    return nextResolve(pathToFileURL(path.join(target, specifier.slice(prefix.length))).href, context);
                }
            }
            return nextResolve(specifier, context);
        }
    });

    class MockElement {
        constructor(tag = 'div') {
            this.tagName = tag.toUpperCase();
            this.id = '';
            this.className = '';
            this.innerHTML = '';
            this.textContent = '';
            this.style = {};
            this.dataset = {};
            this.children = [];
            this.classList = { add() {}, remove() {}, contains() { return false; } };
        }
        appendChild(child) {
            this.children.push(child);
            if (child.tagName === 'LINK' && child.onload) {
                queueMicrotask(() => child.onload());
            }
            if (child.tagName === 'SCRIPT' && child.onload) {
                const srcPath = path.resolve(root, child.src);
                vm.runInThisContext(fs.readFileSync(srcPath, 'utf8'), { filename: srcPath });
                queueMicrotask(() => child.onload());
            }
            return child;
        }
        insertAdjacentElement() {}
        removeChild() {}
        remove() {}
        setAttribute(k, v) { this[k] = v; }
        removeAttribute(k) { delete this[k]; }
        getAttribute(k) { return this[k] ?? null; }
        querySelector(sel) {
            if (sel === 'script[type="importmap"]') {
                return {
                    textContent: JSON.stringify({
                        imports: {
                            '@utils/': './core/utils/',
                            '@jspsych/': './core/jspsych/',
                            '@tasks/': './tasks/',
                            '@api/': './api/',
                            '@images/': './assets/images/'
                        }
                    })
                };
            }
            return null;
        }
        querySelectorAll() { return []; }
        addEventListener() {}
        removeEventListener() {}
        getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
        focus() {}
        blur() {}
    }

    globalThis.Element = MockElement;
    const displayEl = new MockElement('div');
    displayEl.id = 'display_element';
    const headEl = new MockElement('head');
    const bodyEl = new MockElement('body');
    const htmlEl = new MockElement('html');

    globalThis.window = globalThis;
    globalThis.self = globalThis;
    globalThis.parent = { location: { origin: 'http://localhost:3000' }, postMessage() {} };
    globalThis.location = {
        protocol: 'http:',
        search: '?participant_id=debug_sim',
        hostname: 'localhost',
        origin: 'http://localhost:3000',
        href: 'http://localhost:3000/'
    };
    globalThis.innerWidth = 1280;
    globalThis.innerHeight = 800;
    globalThis.devicePixelRatio = 1;
    globalThis.screen = { width: 1280, height: 800, orientation: { type: 'landscape-primary', angle: 0 } };
    globalThis.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
    globalThis.getComputedStyle = () => ({ display: 'none' });
    globalThis.addEventListener = () => {};
    globalThis.removeEventListener = () => {};
    globalThis.context = 'relmed';
    globalThis.debug = true;
    globalThis.participantID = 'debug_sim';
    globalThis.max_instruction_fails = 3;
    Object.defineProperty(globalThis, 'navigator', {
        value: { userAgent: 'NodeSimulateTest', maxTouchPoints: 0 },
        configurable: true
    });

    globalThis.document = {
        readyState: 'complete',
        referrer: 'http://localhost:3000/',
        head: headEl,
        body: bodyEl,
        documentElement: htmlEl,
        createElement: (tag) => new MockElement(tag),
        getElementById: (id) => (id === 'display_element' ? displayEl : null),
        querySelector: (sel) => {
            if (sel === '#display_element') return displayEl;
            if (sel === 'html') return htmlEl;
            return headEl.querySelector(sel);
        },
        querySelectorAll: () => [],
        addEventListener() {},
        removeEventListener() {}
    };

    for (const scriptRel of [
        'core/jspsych/jspsych.js',
        'core/jspsych/plugin-html-keyboard-response.js',
        'core/jspsych/plugin-html-button-response.js',
        'core/jspsych/plugin-fullscreen.js',
        'core/jspsych/plugin-instructions.js',
        'core/jspsych/plugin-preload.js',
        'core/jspsych/plugin-call-function.js',
        'tasks/fishing-net/plugin-fishing-net.js'
    ]) {
        const full = path.join(root, scriptRel);
        vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
    }

    const origLog = console.log;
    console.log = () => {};
    try {
        const { createTaskTimeline } = await import('../api/index.js');
        const { computeRelativeFishingNetBonus } = await import('../tasks/fishing-net/index.js');

        // 1. Default config: instructions + practice + quiz + 100 trials on schedule_03, spatial_task_interval = 0
        globalThis.jsPsych = globalThis.initJsPsych({
            display_element: 'display_element',
            on_trial_start(trial) {
                if (trial.phase !== 'trial') return;
                assert.equal(trial.update_duration_ms, 2000);
                assert.equal(trial.response_deadline, trial.is_practice ? 0 : 4000);
            }
        });
        const t1 = await createTaskTimeline('fishing_net', {});
        await globalThis.jsPsych.simulate(t1, 'data-only');
        const main1 = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        const quiz1 = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_quiz_question' }).values();
        const practice = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_practice_trial' }).values();
        assert.equal(practice.length, 12);
        assert.ok(practice.every(row => row.is_practice && row.include_spatial));
        assert.deepEqual(quiz1.map(row => row.correct_index), [2, 1, 2, 0]);
        const bonus1 = computeRelativeFishingNetBonus();
        assert.equal(main1.length, 100);
        assert.ok(main1.every((t) => t.include_spatial === true));
        assert.equal(quiz1.length, 4);
        assert.ok(quiz1.every((q) => q.correct === true));
        assert.equal(bonus1.min, 0);
        assert.equal(bonus1.max, 17);
        assert.ok(bonus1.earned > 0 && bonus1.earned <= 17);

        // 2. Interval config: spatial_task_interval = 1 (alternating true/false)
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const t2 = await createTaskTimeline('fishing_net', { n_trials: 12, spatial_task_interval: 1, include_instructions: false });
        await globalThis.jsPsych.simulate(t2, 'data-only');
        const main2 = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        assert.equal(main2.length, 12);
        assert.deepEqual(main2.map((t) => t.include_spatial), [true, false, true, false, true, false, true, false, true, false, true, false]);

        // 3. Disabled spatial config: spatial_task_interval = null
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const t3 = await createTaskTimeline('fishing_net', { n_trials: 10, spatial_task_interval: null, include_instructions: true });
        await globalThis.jsPsych.simulate(t3, 'data-only');
        const main3 = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        const warmup3 = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_practice_spatial' }).values();
        assert.equal(main3.length, 10);
        assert.ok(main3.every((t) => t.include_spatial === false));
        assert.equal(warmup3.length, 0);

        // 4. Mid-block resumption (even with include_instructions: true, instructions/quiz are skipped and prior nets preserved in bonus)
        globalThis.location.search = '?participant_id=debug_sim&module_state=fishing_net_block_2_trial_3_total_14_nets_1_item_2_contents_18.5_invested_2';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const t4 = await createTaskTimeline('fishing_net', { n_trials: 20, include_instructions: true });
        await globalThis.jsPsych.simulate(t4, 'data-only');
        const main4 = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        const quiz4 = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_quiz_question' }).values();
        const resume4 = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_resume' }).values();
        const bonus4 = computeRelativeFishingNetBonus();
        assert.equal(main4.length, 6);
        assert.equal(quiz4.length, 0);
        assert.equal(resume4.length, 1);
        assert.equal(main4[0].block, 2);
        assert.equal(main4[0].trial_in_block, 4);
        assert.equal(main4[0].prior_bucket_item, 2);
        assert.equal(main4[0].prior_bucket_contents, 18.5);
        assert.equal(main4[0].prior_trials_invested, 2);
        assert.ok(bonus4.earned >= 1);

        // On schedule_03, net 5 offers 18 octopuses on rows 19 and 20 against a target of 36.
        globalThis.location.search = '?participant_id=debug_sim&module_state=fishing_net_block_5_trial_19_total_51_nets_4_item_2_contents_18_invested_1';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const exactFillTimeline = await createTaskTimeline('fishing_net', { n_trials: 53 });
        await globalThis.jsPsych.simulate(exactFillTimeline, 'data-only');
        const [fill, next] = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net' }).values();
        assert.equal(fill.bucket_contents, 36);
        assert.equal(fill.net_completed, true);
        assert.equal(next.block, 6);
        assert.equal(next.prior_bucket_contents, 0);
        assert.equal(computeRelativeFishingNetBonus().earned, 5);

        // Reloading between the last catch and the summary must not announce catch 53 of 52.
        globalThis.location.search = '?participant_id=debug_sim&module_state=fishing_net_block_5_finish_total_52_nets_5';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        await globalThis.jsPsych.simulate(await createTaskTimeline('fishing_net', { n_trials: 52 }), 'data-only');
        const lastCatch = globalThis.jsPsych.data.get();
        assert.deepEqual(lastCatch.select('trialphase').values, ['fishing_net_init', 'fishing_net_complete']);
        assert.match(lastCatch.last(1).values()[0].stimulus, /5 nets<\/strong> across 52 catches/);

        // 5. Multi-session: same deterministic 1-of-4 schedule across Session 1 & Session 2, distinct creature sets,
        // and programmatic participant_id override without mutating window.participantID
        globalThis.location.search = '?participant_id=debug_sim';
        globalThis.participantID = 'debug_sim';
        const expectedSchedule = resolveFishingNetSchedule({ sequence: 'participant_random' }, 'prog_p1');

        globalThis.session = 'Session 1';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const t5a = await createTaskTimeline('fishing_net', { n_trials: 5, sequence: 'participant_random', participant_id: 'prog_p1', stimulus_set: 'session', session: 'Session 1', include_instructions: false });
        await globalThis.jsPsych.simulate(t5a, 'data-only');
        const main5a = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        assert.equal(main5a[0].schedule, expectedSchedule);
        assert.equal(main5a[0].stimulus_set, 'set_1');
        assert.equal(main5a[0].spatial_probes.length, 3);

        globalThis.session = 'Session 2';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const t5b = await createTaskTimeline('fishing_net', { n_trials: 5, sequence: 'participant_random', participant_id: 'prog_p1', stimulus_set: 'session', session: 'Session 2', include_instructions: false });
        await globalThis.jsPsych.simulate(t5b, 'data-only');
        const main5b = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        assert.equal(main5b[0].schedule, expectedSchedule);
        assert.equal(main5b[0].stimulus_set, 'set_2');

        // 6. saveUrlParameters() + stimulus_set=session must record resolved 'set_2' and preserve 'stimulus_set_mode' (#6)
        const { saveUrlParameters } = await import('../core/utils/index.js');
        globalThis.location.search = '?participant_id=debug_sim&session=Session+2&stimulus_set=session';
        globalThis.session = 'Session 2';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        saveUrlParameters();
        const t6 = await createTaskTimeline('fishing_net', { n_trials: 5, stimulus_set: 'session', session: 'Session 2', include_instructions: false });
        await globalThis.jsPsych.simulate(t6, 'data-only');
        const main6 = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        assert.equal(main6.length, 5);
        assert.ok(main6.every((t) => t.stimulus_set === 'set_2' && t.stimulus_set_mode === 'session'));

        // 7. Instance-scoped bonus computation across two coexisting timelines (#7)
        globalThis.location.search = '?participant_id=debug_sim';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const t100 = await createTaskTimeline('fishing_net', { n_trials: 100, task_name: 'fn_100', include_instructions: false });
        const t5Other = await createTaskTimeline('fishing_net', { n_trials: 5, task_name: 'fn_5', include_instructions: false });
        assert.equal(typeof t5Other.computeBonus, 'function');
        await globalThis.jsPsych.simulate(t100, 'data-only');
        const scopedBonus = computeRelativeFishingNetBonus();
        assert.equal(scopedBonus.max, 17);
        assert.ok(scopedBonus.earned > 1, `expected > 1 earned nets on 100 trials, got ${scopedBonus.earned}`);
        assert.equal(t100.computeBonus().max, 17);
        assert.equal(t5Other.computeBonus().max, 1);

        const { computeTotalBonus } = await import('../core/utils/index.js');
        const { getTask } = await import('../api/index.js');

        // 8. Resumption checkpoint ordering (#1), resume screen preservation (#3), and single-counted bonus (#4)
        const posted = [];
        globalThis.location.hostname = 'relmed.ac.uk';
        globalThis.parent = { location: { origin: 'http://localhost:3000' }, postMessage(msg) { posted.push(msg); } };
        globalThis.session_state = {
            pilt: { earned: 10, min: 0, max: 20 },
            fishing_net: { earned: 3, min: 0, max: 3 }
        };
        globalThis.location.search = '?participant_id=debug_sim&module_state=fishing_net_block_3_finish_total_21_nets_3';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const tResume = await createTaskTimeline('fishing_net', { n_trials: 27, checkpoint_interval: 5, include_instructions: true });
        await globalThis.jsPsych.simulate(tResume, 'data-only');
        const stateMsgs = posted.filter((m) => 'state' in m).map((m) => m.state);
        assert.ok(!stateMsgs.includes('fishing_net_task_resume'), 'resume screen must not overwrite checkpoint');
        const checkpoint = stateMsgs.map(state => parseFishingNetResumption(state)).find(state => state && !state.blockFinished);
        assert.ok(checkpoint, 'expected a mid-net checkpoint');
        const saved = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net', total_trial_number: checkpoint.totalTrials }).values()[0];
        assert.equal(checkpoint.bucketContents, saved.bucket_contents);
        const checkpointIdxs = [];
        posted.forEach((m, idx) => { if ('state' in m && m.state.startsWith('fishing_net_block_')) checkpointIdxs.push(idx); });
        assert.ok(checkpointIdxs.length >= 1, 'should emit at least one block/trial checkpoint');
        for (const cIdx of checkpointIdxs) {
            const prevDataIdx = posted.slice(0, cIdx).map((m, i) => ('data' in m ? i : -1)).filter((i) => i >= 0).pop();
            assert.ok(prevDataIdx !== undefined && prevDataIdx === cIdx - 1, 'REDCap save must immediately precede each checkpoint advance');
        }
        const sessionStateMsgs = posted.filter((m) => 'session_state' in m).map((m) => JSON.parse(m.session_state));
        assert.ok(sessionStateMsgs.length >= 1);
        assert.deepEqual(sessionStateMsgs[0].fishing_net, { earned: 3, min: 0, max: 3 });
        assert.deepEqual(sessionStateMsgs[0].pilt, { earned: 10, min: 0, max: 20 });
        assert.equal(globalThis.session_state.fishing_net, undefined);
        assert.deepEqual(globalThis.session_state.pilt, { earned: 10, min: 0, max: 20 });
        assert.equal(
            computeTotalBonus({
                elements: [{ type: 'task', name: 'fishing_net', __task: getTask('fishing_net') }],
                max_bonus: 1.0,
                min_prop_bonus: 0.0
            }),
            1.0
        );

        // Reloading at fishing_net_finish skips repeating trials and keeps banked bonus intact
        globalThis.session_state = { fishing_net: { earned: 3, min: 0, max: 3 } };
        globalThis.location.search = '?participant_id=debug_sim&module_state=fishing_net_finish';
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const tFinished = await createTaskTimeline('fishing_net', { n_trials: 27, include_instructions: true });
        assert.equal(tFinished.length, 0);
        assert.equal(
            computeTotalBonus({
                elements: [{ type: 'task', name: 'fishing_net', __task: getTask('fishing_net') }],
                max_bonus: 1.0,
                min_prop_bonus: 0.0
            }),
            1.0
        );
        globalThis.session_state = {};

        // 9. Prolific quiz failure limit enforcement (#2) even when window.max_instruction_fails is undefined
        globalThis.location.hostname = 'localhost';
        globalThis.location.search = '?participant_id=debug_sim';
        globalThis.context = 'prolific';
        delete globalThis.max_instruction_fails;
        globalThis.jsPsych = globalThis.initJsPsych({ display_element: 'display_element' });
        const tKick = await createTaskTimeline('fishing_net', {
            n_trials: 5,
            spatial_task_interval: null,
            max_instruction_fails: 3,
            include_instructions: true
        });
        const forceQuizFail = (nodes) => {
            for (const n of nodes) {
                if (n?.data?.quiz_question === 'q2_switch_forfeit') {
                    n.simulation_options = { data: { response: (n.data.correct_index + 1) % 3 } };
                }
                if (Array.isArray(n?.timeline)) forceQuizFail(n.timeline);
            }
        };
        forceQuizFail(tKick);
        await globalThis.jsPsych.simulate(tKick, 'data-only');
        const kickQuizRows = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_quiz_question' }).values();
        const kickOutRows = globalThis.jsPsych.data.get().filter({ trialphase: 'kick-out' }).values();
        const mainAfterKick = globalThis.jsPsych.data.get().filter({ trial_type: 'fishing-net', phase: 'trial', is_practice: false }).values();
        assert.equal(kickQuizRows.length, 12); // 3 failed attempts x 4 questions
        const reviews = globalThis.jsPsych.data.get().filter({ trialphase: 'fishing_net_quiz_review' }).values();
        assert.equal(reviews.length, 2);
        for (const review of reviews) {
            assert.match(review.stimulus, /Question 2/);
            assert.doesNotMatch(review.stimulus, /Question [134]/);
        }
        assert.ok(kickOutRows.length >= 1, 'kick-out trial must run on Prolific after max_instruction_fails');
        assert.equal(mainAfterKick.length, 0, 'main task must not start after quiz kick-out');

        // 10. Invalid sequence or stimulus_set (including removed 'random'/'auto' aliases) rejects loudly (#8)
        globalThis.context = 'relmed';
        globalThis.max_instruction_fails = 3;
        await assert.rejects(
            () => createTaskTimeline('fishing_net', { sequence: 'schedule_04' }),
            /Invalid fishing_net sequence/
        );
        await assert.rejects(
            () => createTaskTimeline('fishing_net', { sequence: 'schedule_06' }),
            /Invalid fishing_net sequence/
        );
        await assert.rejects(
            () => createTaskTimeline('fishing_net', { sequence: 'random' }),
            /Invalid fishing_net sequence/
        );
        await assert.rejects(
            () => createTaskTimeline('fishing_net', { stimulus_set: 'set_99' }),
            /Invalid fishing_net stimulus_set/
        );
        await assert.rejects(
            () => createTaskTimeline('fishing_net', { stimulus_set: 'auto' }),
            /Invalid fishing_net stimulus_set/
        );
    } finally {
        console.log = origLog;
    }
});
