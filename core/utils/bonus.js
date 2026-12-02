/**
 * Bonus calculation utilities for experimental tasks
 * Handles bonus computation and payment tracking across different experimental modules
 */

import { postToParent, endExperiment, updateState, saveDataREDCap } from "./data-handling.js";

/**
 * Rounds a numeric value to a specified number of decimal places
 * @param {number} value - The number to round
 * @param {number} digits - Number of decimal places (default: 2)
 * @returns {number} The rounded value
 */
function roundDigits(value, digits = 2) {
    const multiplier = Math.pow(10, digits);
    return Math.round(value * multiplier) / multiplier;
}

/**
 * Creates a deep copy of the session state object
 * @returns {Object} Deep copy of window.session_state
 */
function deepCopySessionState() {
    const base = window.session_state || {};
    const copy = {};
    for (const key in base) {
        copy[key] = { ...base[key] };
    }
    return copy;
}

/**
 * The bonus a task in a module contributes: what earlier sittings banked in window.session_state
 * (see updateBonusState) plus what this sitting's jsPsych data adds.
 *
 * session_state is the state the website launched this sitting with, and it is never updated
 * in place: each updateBonusState posts launch state + this sitting's running total, so the
 * banked amount and the current sitting's data never overlap, however often the state was
 * saved. A task that adds no trials on resume (Robot Factory is never repeated) contributes its
 * banked amount alone.
 *
 * Reversal is the exception, as in updateBonusState: its banked min and max are not kept, so
 * its banked earnings cannot be put on the same scale and only this sitting's data counts.
 *
 * @param {Object} task - A TaskRegistry entry
 * @param {string} taskName - The task's task_name (its key in session_state)
 * @returns {Object|null} {earned, min, max}, or null for a task without a bonus
 */
function taskBonusWithBanked(task, taskName) {
    if (!task || typeof task.computeBonus !== 'function') return null;
    const current = task.computeBonus();
    if (!current || typeof current !== 'object') return null;

    const banked = (taskName && taskName !== 'reversal' && window.session_state && window.session_state[taskName]) || {};
    const value = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
    return {
        earned: value(banked.earned) + value(current.earned),
        min: value(banked.min) + value(current.min),
        max: value(banked.max) + value(current.max)
    };
}

/**
 * Computes the total bonus payment for a module (or a single task run as one)
 * Scales performance between minimum and maximum bonus amounts, counting what earlier
 * sittings of an interrupted module banked once each
 * @returns {number} Total bonus amount in GBP
 */

function computeTotalBonus(module) {

    // Maximum bonus amounts for each task type
    const min_bonus = module.max_bonus * module.min_prop_bonus;

    // Initialize cumulative bonus values
    let totalEarned = 0;
    let totalMin = 0;
    let totalMax = 0;

    // Each task_name is counted once, so a banked amount can't be added twice
    const counted = new Set();

    // Iterate over module elements
    for (const element of module.elements) {
        // Check if element is a task
        if (element.type === "task") {
            // Get the task object
            const task = element.__task;
            const taskName = (element.config && element.config.task_name) ||
                (task && task.defaultConfig && task.defaultConfig.task_name) || element.name;
            if (counted.has(taskName)) continue;

            const bonusResult = taskBonusWithBanked(task, taskName);
            if (bonusResult) {
                counted.add(taskName);
                totalEarned += bonusResult.earned;
                totalMin += bonusResult.min;
                totalMax += bonusResult.max;
            }
        }
    }

    // Calculate proportion of performance between min and max possible scores
    const prop = Math.max(0, Math.min(1, (totalEarned - totalMin) / (totalMax - totalMin)));
    const totalBonus = prop * (module.max_bonus - min_bonus) + min_bonus;

    // Add insurance to ensure bonus is never below minimum or NaN
    return Number.isNaN(totalBonus) ? min_bonus : totalBonus;
}

/**
 * Updates the session state with current task bonus information
 * Sends updated bonus data to parent window via postMessage
 */

function updateBonusState(settings) {
    // Initialize an updated session state object
    const updated_session_state_obj = deepCopySessionState();

    // Initialize the task-specific object if it doesn't exist
    if (!updated_session_state_obj[settings.task_name]) {
        updated_session_state_obj[settings.task_name] = {
            earned: 0,
            min: 0,
            max: 0
        };
    }
    
    // Get the previous bonus values from session state for this specific task
    const prevBonus = {
        earned: updated_session_state_obj[settings.task_name].earned || 0,
        min: updated_session_state_obj[settings.task_name].min || 0,
        max: updated_session_state_obj[settings.task_name].max || 0
    };
    console.log(`Last saved bonus for ${settings.task_name}:`, prevBonus);

    // Get task-specific bonus data
    const taskBonus = settings.__task.computeBonus() || {earned: 0, min: 0, max: 0};
    
    // Calculate the new bonus values
    const newBonus = {
        earned: prevBonus.earned + taskBonus.earned,
        min: prevBonus.min + taskBonus.min,
        max: prevBonus.max + taskBonus.max
    };

    // Update the task-specific values in the session state
    updated_session_state_obj[settings.task_name].earned = roundDigits(newBonus.earned);
    if (settings.task_name !== "reversal") {
        // For all tasks except reversal, we update the min and max in bonus state
        updated_session_state_obj[settings.task_name].min = roundDigits(newBonus.min);
        updated_session_state_obj[settings.task_name].max = roundDigits(newBonus.max);
    }

    // Send the updated state back to the parent window
    console.log("To-be-updated bonus:", updated_session_state_obj);
    postToParent({
        session_state: JSON.stringify(updated_session_state_obj)
    });
}

/**
 * jsPsych trial configuration for displaying bonus payment information
 * Shows final bonus amount and handles bonus state updates
 *
 * Writes the `bonus_trial` / `bonus_trial_end` states, which a module resumes at (see
 * moduleResumeIndex), so a reload here doesn't restart the module.
 *
 * @param {Object} module - The module (or a single task wrapped as one) whose bonus to show
 * @param {Object} [options]
 * @param {boolean} [options.endsExperiment=true] - Whether this is the last screen, so it sends
 *   endTask (endExperiment) when it finishes. A module's own end message follows its bonus
 *   screen and sends endTask itself, so modules pass false: the website gets endTask once.
 */
function bonusTrial(module, { endsExperiment = true } = {}) {
    return {
        type: jsPsychHtmlButtonResponse,
        css_classes: ['instructions'],
        stimulus: function (trial) {
            // Determine context-appropriate terminology
            let stimulus =  `Congratulations! You are nearly at the end of this module!`      
            const total_bonus = computeTotalBonus(module);
            stimulus += `
                    <p>It is time to reveal your total bonus payment for this module.</p>
                    <p>Altogether, you will earn an extra ${total_bonus.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })}.</p>
                `;
            return stimulus;
    },
    choices: ['Continue'],
    data: { trialphase: 'bonus_trial' },
    on_start: () => {
        updateState(`bonus_trial`);
        
        const bonus = computeTotalBonus(module).toFixed(2);
        
        jsPsych.data.addProperties({
            bonus: bonus
        });
        
        postToParent({bonus: bonus});
        
        saveDataREDCap();
    },
    on_finish: (data) => {
        updateState('bonus_trial_end');

        if (endsExperiment) endExperiment();
    },
    simulation_options: {
      simulate: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' // Simulate the bonus trial in development mode
    }
  };
}

// Export functions for use in other modules
export {
    roundDigits,
    deepCopySessionState,
    computeTotalBonus,
    updateBonusState,
    bonusTrial
};
