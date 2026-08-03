/**
 * Robot Factory go/no-go task utilities
 *
 * Builds the trial list from a runsheet, draws the per-participant rune assignment, and
 * computes the task's contribution to the bonus.
 *
 * The design is Sam Zorowitz's orthogonalised go/no-go ("Robot Factory") task: four robot types
 * cross the action that pays (go / no-go) with valence (win points / avoid losing points), so
 * Pavlovian bias shows up as an interaction between the two. Ported from nivlab/RobotFactory,
 * study02-jspsych branch (app/static/js/pit-experiment.js).
 */

/**
 * The three rune alphabets a participant can be given, each split into two sets of twelve -
 * one set per block, so no rune is ever reused across blocks. Runes are meaningless shapes;
 * using a font rather than images keeps them crisp at any scale.
 */
const RUNE_SETS = {
    elianto: {
        a: ['U', 'L', 'A', 'G', 'P', 'S', 'W', 'E', 'K', 'D', 'J', 'V'],
        b: ['M', 'R', 'Y', 'H', 'Z', 'C', 'B', 'T', 'X', 'F', 'N', 'Q']
    },
    bacs1: {
        a: ['B', 'Z', 'J', 'R', 'V', 'E', 'T', 'F', 'A', 'C', 'L', 'Q'],
        b: ['Y', 'H', 'P', 'M', 'U', 'S', 'K', 'D', 'O', 'I', 'G', 'N']
    },
    bacs2: {
        a: ['J', 'W', 'X', 'Z', 'G', 'O', 'C', 'E', 'H', 'Q', 'T', 'Y'],
        b: ['M', 'B', 'K', 'V', 'R', 'P', 'L', 'S', 'U', 'A', 'F', 'N']
    }
};

/**
 * Colour schemes for the scanner light, which is the Pavlovian cue - it tells the participant
 * the stakes (win points vs avoid losing points) before they have to act, but says nothing
 * about which action is correct.
 *
 * Two schemes, because the same trial sequence runs in every session and the colours are what
 * stop one session's learning transferring to the next. Both pairs separate mainly along the
 * blue-to-warm axis, which is the axis preserved under the common red-green colour vision
 * deficiencies - a pair a participant cannot tell apart would remove the cue entirely.
 * Scheme A is the original study's.
 */
const COLOR_SCHEMES = {
    A: {
        win: { name: 'blue', scanner: '#3366ff99', outcome: '#1a3ea7' },
        lose: { name: 'red', scanner: '#f73b6a7A', outcome: '#930a25' }
    },
    B: {
        win: { name: 'purple', scanner: '#7c5cff99', outcome: '#4c2a9e' },
        lose: { name: 'amber', scanner: '#f0a0207A', outcome: '#8a5200' }
    }
};

/**
 * Robot body palettes, the second surface feature that varies by session. Two colour schemes
 * alone would repeat every other session; pairing them with three bodies means no session in
 * the battery shares an appearance with any other.
 */
const ROBOT_BODIES = {
    grey: { body: '#a9a9ad', limb: '#555555', foot: '#cccccc' },
    bronze: { body: '#b08d57', limb: '#6b4f2a', foot: '#d8c39a' },
    slate: { body: '#8fa3bf', limb: '#3f5068', foot: '#c3cfe0' }
};

/**
 * Which appearance each session gets. Consecutive sessions always differ in both the scanner
 * colours and the robot body, and no (scheme, body) combination is used twice.
 */
const SESSION_APPEARANCE = {
    screening: { scheme: 'B', body: 'bronze' },
    wk0: { scheme: 'A', body: 'grey' },
    wk2: { scheme: 'B', body: 'slate' },
    wk4: { scheme: 'A', body: 'bronze' },
    wk24: { scheme: 'B', body: 'grey' },
    wk28: { scheme: 'A', body: 'slate' }
};

/**
 * Resolves the colour scheme and robot body for a session.
 *
 * @param {Object} settings - Task configuration settings
 * @param {string} settings.session - Session identifier
 * @returns {Object} `{colors, robot, scheme, body}`
 */
function getSessionAppearance(settings) {
    const key = SESSION_APPEARANCE[settings.session];
    if (!key) {
        console.warn(`No Robot Factory appearance defined for session "${settings.session}", using wk0's.`);
    }
    const resolved = key || SESSION_APPEARANCE.wk0;

    return {
        colors: COLOR_SCHEMES[resolved.scheme],
        robot: ROBOT_BODIES[resolved.body],
        scheme: resolved.scheme,
        body: resolved.body
    };
}

/**
 * Settings the scoring functions need but cannot be handed: the registry calls computeBonus
 * with no arguments, so createRobotGNGTimeline stashes them here instead.
 *
 * `pointsToPounds` converts task points for a module's shared bonus pool; `taskName` is the
 * trialphase written by the main blocks, which is what separates them from the practice trials.
 */
let pointsToPounds = 0.01;
let taskName = 'robot_gng';

/**
 * Records the settings used by computeRelativeRobotGNGBonus and totalRobotGNGPoints.
 * @param {Object} settings - Task configuration settings
 */
function configureRobotGNGScoring(settings) {
    if (typeof settings.points_to_pounds === 'number' && Number.isFinite(settings.points_to_pounds)) {
        pointsToPounds = settings.points_to_pounds;
    }
    if (settings.task_name) {
        taskName = settings.task_name;
    }
}

/**
 * Draws the rune alphabet and rune-to-block assignment for this participant.
 *
 * Which alphabet, whether each set is presented in forward or reverse order, and which set goes
 * with which block are all randomised, so any accidental structure in a particular alphabet is
 * spread across participants rather than confounded with condition.
 *
 * @returns {Object} `{rune_set, runes}` where runes[blockIndex][stimulusIndex] is a rune
 */
function drawRuneAssignment() {
    const setNames = Object.keys(RUNE_SETS);
    const rune_set = setNames[Math.floor(Math.random() * setNames.length)];

    let runes_a = RUNE_SETS[rune_set].a.slice();
    let runes_b = RUNE_SETS[rune_set].b.slice();

    if (Math.random() < 0.5) runes_a.reverse();
    if (Math.random() < 0.5) runes_b.reverse();

    const runes = Math.random() < 0.5 ? [runes_a, runes_b] : [runes_b, runes_a];

    return { rune_set, runes };
}

/**
 * Fisher-Yates shuffle of a copy of the given array.
 * @param {Array} arr - Array to shuffle
 * @returns {Array} A shuffled copy
 */
function shuffled(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * Decides the order in which each quartet's four trials are presented.
 *
 * Which *trials* give confusing feedback is fixed by the schedule, but which *robot type* meets
 * them depends on how each quartet is ordered - and that matters as much as the positions do.
 * Left to a free shuffle it comes out badly skewed: over 2000 simulated participants the gap
 * between the most- and least-confused robot type averaged 6.6 trials and reached 18. Since
 * valence crossed with required action is exactly what this task contrasts, a cell that gets
 * systematically less misleading feedback than its neighbours is easier to learn for reasons
 * that have nothing to do with the participant.
 *
 * So the confusing slots are assigned to robot types deliberately: a greedy first pass hands
 * each one to the type with the fewest so far, then a repair pass moves slots off any
 * over-represented type onto an under-represented one until the counts are as level as the
 * runsheet allows. On the shipped sequence that is exactly 12 trials for each of the four
 * types, for every participant. Everything not pinned by that constraint - the order of the
 * non-confusing trials, and the tie-breaks - is still shuffled per participant, as in the
 * original.
 *
 * (A greedy pass on its own is not enough: it left go-to-win on exactly 10 of the 48 for every
 * participant, which is a bias in the group mean, not noise that averages out.)
 *
 * @param {Array<Object>} runsheets - The runsheets being used
 * @param {Array<number>} confusingSchedule - Flat per-trial confusing flags
 * @returns {Array<Array<number>>} One presentation order per quartet, indexing into the quartet
 */
function chooseQuartetOrders(runsheets, confusingSchedule) {
    const quartets = [];
    let n = 0;
    runsheets.forEach((runsheet) => {
        runsheet.robots.forEach((robots) => {
            const flags = confusingSchedule.slice(n, n + 4);
            quartets.push({
                robots: robots,
                confusingSlots: flags.map((f, slot) => (f ? slot : -1)).filter(slot => slot >= 0),
                picks: []
            });
            n += 4;
        });
    });

    const confusingQuartets = quartets.filter(q => q.confusingSlots.length > 0);
    const totalConfusing = confusingQuartets.reduce((sum, q) => sum + q.confusingSlots.length, 0);
    const floorTarget = Math.floor(totalConfusing / 4);
    const ceilTarget = Math.ceil(totalConfusing / 4);
    const count = [0, 0, 0, 0];

    // Pass 1: greedy, in a random quartet order so no type is starved by position in the run
    shuffled(confusingQuartets).forEach((quartet) => {
        quartet.confusingSlots.forEach(() => {
            // A quartet can repeat a robot type, but each slot must take a different entry
            const options = [0, 1, 2, 3].filter(k => !quartet.picks.includes(k));
            let lowest = Infinity;
            let ties = [];
            options.forEach((k) => {
                const c = count[quartet.robots[k]];
                if (c < lowest) { lowest = c; ties = [k]; }
                else if (c === lowest) { ties.push(k); }
            });
            const pick = ties[Math.floor(Math.random() * ties.length)];
            quartet.picks.push(pick);
            count[quartet.robots[pick]]++;
        });
    });

    // Pass 2: repair. Capped rather than while(true) - a runsheet where the counts cannot be
    // levelled should leave the task running with the best split found, not hang the browser.
    for (let iteration = 0; iteration < 500; iteration++) {
        const over = count.findIndex(c => c > ceilTarget);
        const under = count.findIndex(c => c < floorTarget);
        if (over === -1 || under === -1) break;

        let moved = false;
        for (const quartet of shuffled(confusingQuartets)) {
            for (let s = 0; s < quartet.picks.length; s++) {
                if (quartet.robots[quartet.picks[s]] !== over) continue;
                const alternative = [0, 1, 2, 3].find(
                    k => quartet.robots[k] === under && !quartet.picks.includes(k)
                );
                if (alternative === undefined) continue;
                quartet.picks[s] = alternative;
                count[over]--;
                count[under]++;
                moved = true;
                break;
            }
            if (moved) break;
        }
        if (!moved) {
            console.warn('Robot Factory: could not level confusing trials across robot types; counts are', count);
            break;
        }
    }

    // Turn the picks into full presentation orders
    return quartets.map((quartet) => {
        if (!quartet.confusingSlots.length) return shuffled([0, 1, 2, 3]);

        const order = new Array(4);
        quartet.confusingSlots.forEach((slot, i) => { order[slot] = quartet.picks[i]; });

        const remaining = shuffled([0, 1, 2, 3].filter(k => !quartet.picks.includes(k)));
        for (let slot = 0; slot < 4; slot++) {
            if (order[slot] === undefined) order[slot] = remaining.pop();
        }
        return order;
    });
}

/**
 * Number of trials in a miniblock of the confusing-feedback schedule.
 */
const MINIBLOCK_SIZE = 10;

/**
 * Expands the miniblock schedule into a flat per-trial flag.
 *
 * The schedule (see sequences/trial_sequence.js) lists, for each miniblock of 10 trials, the
 * two positions within it that give misleading feedback. Flattening it here means the rest of
 * the code only ever asks "is trial n confusing?".
 *
 * @param {number} nTrials - How many trials the task will run
 * @returns {Array<number>} 1 for a confusing trial, 0 otherwise, one entry per trial
 */
function expandConfusingSchedule(nTrials) {
    if (typeof robot_gng_confusing_schedule === 'undefined') {
        console.error('Robot Factory confusing schedule not loaded - check the task sequence configuration.');
        return new Array(nTrials).fill(0);
    }

    const flat = [];
    robot_gng_confusing_schedule.forEach(([first, second]) => {
        for (let p = 0; p < MINIBLOCK_SIZE; p++) {
            flat.push(p === first || p === second ? 1 : 0);
        }
    });

    if (flat.length < nTrials) {
        // Better to run the tail with honest feedback than to silently wrap the schedule and
        // break the 2-in-10 guarantee at the seam
        console.error(`Robot Factory confusing schedule covers ${flat.length} trials but the task runs ${nTrials}; the remainder will not be confusing.`);
        while (flat.length < nTrials) flat.push(0);
    }

    return flat.slice(0, nTrials);
}

/**
 * Expands the loaded runsheets into a per-block list of trial parameters.
 *
 * Each runsheet row is a quartet of trials - one of each robot type, or a repeat of some types
 * later in the block - which is presented in a random order. Feedback is probabilistic: on
 * `confusing` trials the outcomes for the correct and incorrect action are swapped, so the
 * correct action pays badly and the participant has to integrate over trials rather than trust
 * any single outcome. Which trials those are is fixed and the same for everyone, so no
 * participant gets an easier draw than another.
 *
 * @param {Object} settings - Task configuration settings
 * @param {number} settings.n_blocks - How many of the loaded runsheets to use
 * @param {Object} aesthetics - Output of drawRuneAssignment()
 * @param {Object} appearance - Output of getSessionAppearance()
 * @returns {Array<Array<Object>>} One array of trial parameter objects per block
 */
function buildRobotGNGBlocks(settings, aesthetics, appearance) {
    if (typeof robot_gng_runsheets === 'undefined') {
        console.error('Robot Factory runsheets not loaded - check the task sequence configuration.');
        return [];
    }

    const runsheets = robot_gng_runsheets.slice(0, settings.n_blocks);
    const nTrials = runsheets.reduce((sum, rs) => sum + rs.robots.length * 4, 0);
    const confusingSchedule = expandConfusingSchedule(nTrials);

    const quartetOrders = chooseQuartetOrders(runsheets, confusingSchedule);

    const blocks = [];
    let n = 0;
    let quartetIndex = 0;

    for (let i = 0; i < runsheets.length; i++) {
        const block = [];

        for (let j = 0; j < runsheets[i].robots.length; j++) {

            quartetOrders[quartetIndex++].forEach((k) => {
                const robot = runsheets[i].robots[j][k];
                const stimulus = runsheets[i].stimuli[j][k];

                // Robot type crosses valence with the action that pays
                const valence = robot < 2 ? 'win' : 'lose';
                const action = robot % 2 === 0 ? 'go' : 'no-go';

                const confusing = confusingSchedule[n];

                let outcome_correct, outcome_incorrect;
                if (valence === 'win') {
                    outcome_correct = confusing ? '+1' : '+10';
                    outcome_incorrect = confusing ? '+10' : '+1';
                } else {
                    outcome_correct = confusing ? '-10' : '-1';
                    outcome_incorrect = confusing ? '-1' : '-10';
                }

                n++;

                block.push({
                    robot_rune: aesthetics.runes[i][stimulus],
                    rune_set: aesthetics.rune_set,
                    scanner_color: appearance.colors[valence].scanner,
                    outcome_color: appearance.colors[valence].outcome,
                    outcome_correct: outcome_correct,
                    outcome_incorrect: outcome_incorrect,
                    correct_action: action,
                    // Trial metadata, copied onto the data row
                    block: i + 1,
                    trial: n,
                    miniblock: Math.floor((n - 1) / MINIBLOCK_SIZE) + 1,
                    stimulus: stimulus,
                    robot: robot + 1,
                    valence: valence,
                    action: action,
                    confusing: confusing
                });
            });
        }

        blocks.push(block);
    }

    return blocks;
}

/**
 * Drops trials the participant already completed before an interruption.
 *
 * State is written per trial as `robot_gng_block_<b>_trial_<t>`, so resumption can restart part
 * way through a block rather than repeating up to 120 trials.
 *
 * @param {Array<Array<Object>>} blocks - Output of buildRobotGNGBlocks
 * @param {string} taskName - Task name used in the state string
 * @returns {Array<Array<Object>>} Blocks with completed trials removed
 */
function applyRobotGNGResumption(blocks, taskName) {
    const state = window.last_state;
    if (!state || typeof state !== 'string' || !state.includes(`${taskName}_block_`)) {
        return blocks;
    }

    const match = state.match(new RegExp(`${taskName}_block_(\\d+)_trial_(\\d+)`));
    if (!match) return blocks;

    const lastBlock = parseInt(match[1], 10);
    const lastTrial = parseInt(match[2], 10);

    // `trial` counts continuously across blocks, so a single comparison covers both
    const remaining = blocks
        .map(block => block.filter(t => t.trial > lastTrial))
        .filter(block => block.length > 0);

    console.log(`Resuming ${taskName} after block ${lastBlock}, trial ${lastTrial}: ${remaining.reduce((s, b) => s + b.length, 0)} trials left.`);

    return remaining;
}

/**
 * Computes the task's contribution to the module bonus.
 *
 * Points are converted to pounds at `points_to_pounds` so this task can be pooled with the
 * money-denominated tasks in the battery. `min` and `max` are the worst and best outcomes that
 * were actually available given the (partly misleading) feedback presented, which is what makes the
 * proportion comparable across tasks.
 *
 * @returns {Object} `{earned, min, max}` in pounds
 */
function computeRelativeRobotGNGBonus() {
    const data = jsPsych.data.get().filter({ trial_type: 'robot-gng', trialphase: taskName });

    const earned = data.select('outcome_points').sum() * pointsToPounds;
    const min = data.select('outcome_points_min').sum() * pointsToPounds;
    const max = data.select('outcome_points_max').sum() * pointsToPounds;

    return { earned, min, max };
}

/**
 * Total points earned so far in the task proper, for display to the participant.
 * @returns {number} Points earned
 */
function totalRobotGNGPoints() {
    return jsPsych.data.get()
        .filter({ trial_type: 'robot-gng', trialphase: taskName })
        .select('outcome_points').sum();
}

export {
    RUNE_SETS,
    COLOR_SCHEMES,
    ROBOT_BODIES,
    SESSION_APPEARANCE,
    getSessionAppearance,
    MINIBLOCK_SIZE,
    expandConfusingSchedule,
    drawRuneAssignment,
    buildRobotGNGBlocks,
    applyRobotGNGResumption,
    computeRelativeRobotGNGBonus,
    totalRobotGNGPoints,
    configureRobotGNGScoring
};
