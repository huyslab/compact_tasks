
/**
 * RELMED Task Battery - Messages Module
 * 
 * This module contains standardized messages and instructions displayed to participants
 * during different phases of the RELMED experiment sessions. It includes:
 * 
 * - Start and end messages for different session types (full_battery, practice)
 * - Formatted warning messages for response timeouts
 * - Dynamic content based on session settings (e.g., week 0 vs other weeks)
 * 
 * The messages support HTML formatting and can include optional fields passed on to the jsPsych instructions trial object.
 */

import { endExperiment } from '@utils/index.js';

const formatted_warning_msg = `
    <div id='vigour-warning-temp' style="
    background-color: rgba(244, 206, 92, 0.9);
    padding: 15px 25px;
    border-radius: 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 24px;
    font-weight: 500;
    color: #182b4b;
    transition: opacity 0.2s ease;
    text-align: center;
    letter-spacing: 0.0px;
    ">Didn't catch a response - moving on</div>
`;


export const messages = {
    full_battery: {
        start_message: (settings) => { 
            return [`<p><b>Thank you for taking part in this session!</b></p>
                <p>The purpose of this session is to examine how people learn from positive and negative feedback while playing games.
                <p>You will play a few simple trial-and-error learning games. Your goal in each game is to win as many coins as possible.</p>
                <p>The games may feel a bit fast-paced because we're interested in your quick, intuitive decisions. Since they're designed around learning from experience, making mistakes is completely expected. Over time, you'll figure out better choices and improve your performance.</p>
                ` + (settings.session === "wk0" ?  `<b>Please read the instructions carefully. They may differ from the training session.</b>` : ""),
                `
                <p>If at some point you are taking too long to respond, you might see a message like this:</p><br>
                ${formatted_warning_msg}
                <br><p>It is perfectly natural to take a bit longer when you are learning something new. However, if you see this message a few times, it may be a sign that you are overthinking your choices.</p>
                <p>If at any point you feel like you need some assistance, you can find our contact details by pressing the question mark in the top right corner. We are happy to help.</p>`
            ];
        },
        end_message: {
            message: `<p>Thank you for completing this session!</p>
                <p>Please call the experimenter.</p>`,
            on_start: endExperiment
        },
        break_message: {
            message: `<p>You can now take a short break.</p><p>Please ring the bell when you are ready to continue.</p>`,
            key_forward: 'c',
            show_clickable_nav: false
        }
    },
    // The CoMPACT practice session (module "practice"): a short try-out of the tasks before
    // someone decides whether to take part. Wording is for the study's ethics review.
    practice: {
        start_message: [
            `<p><b>Welcome to the CoMPACT practice session!</b></p>
            <p>Over the next fifteen minutes or so, you will try out the games used in the CoMPACT study. Nothing you do here is part of the study.</p>
            <p>In the study itself, how well you do in the games will count towards a bonus payment. There is no bonus for this practice.</p>
            <p>You will play a few simple trial-and-error learning games. Your goal in each game is to win as many coins or points as possible.</p>
            <p>The games may feel a bit fast-paced because we're interested in your quick, intuitive decisions. Since they're designed around learning from experience, making mistakes is completely expected. Over time, you'll figure out better choices and improve your performance.</p>
            `,
            `
            <p>If at some point you are taking too long to respond, you might see a message like this:</p><br>
            ${formatted_warning_msg}
            <br><p>It is perfectly natural to take a bit longer when you are learning something new. However, if you see this message a few times, it may be a sign that you are overthinking your choices.</p>
            <p>If you need help at any point, you can contact the study team using the details on the study website.</p>`
        ],
        // Space bar to continue; touch devices (no keyboard) get a button instead
        before_robot_gng: () => navigator.maxTouchPoints > 0
            ? {
                message: `<p><b>One game to go!</b></p><p>Tap Continue when you are ready.</p>`,
                show_clickable_nav: true,
                allow_backward: false,
                button_label_next: 'Continue'
            }
            : {
                message: `<p><b>One game to go!</b></p><p>Press the space bar when you are ready.</p>`,
                key_forward: ' ',
                show_clickable_nav: false
            },
        end_message:  {
            message: 
                `<p>Thank you for completing this module!</p>
                <p>When you click next, your data will be uploaded to the secure server. This may take up to two minutes. Please don't close or refresh your browser at this time.</p>`,
            on_finish: endExperiment
        }
    },
    // CoMPACT study session modules. Wording is for the study's ethics review.
    pilt_to_test: {
        start_message: [
            `<p><b>Thank you for taking part in this session!</b></p>
            <p>You will play a few simple games. Your goal in each game is to win as many coins as possible.</p>
            <p>The games may feel a bit fast-paced because we're interested in your quick, intuitive decisions. Since they're designed around learning from experience, making mistakes is completely expected. Over time, you'll figure out better choices and improve your performance.</p>`,
            `<p>If at some point you are taking too long to respond, you might see a message like this:</p><br>
            ${formatted_warning_msg}
            <br><p>It is perfectly natural to take a bit longer when you are learning something new. However, if you see this message a few times, it may be a sign that you are overthinking your choices.</p>
            <p>If you need help at any point, you can contact the study team using the details on the study website.</p>`
        ],
        end_message: {
            message: `<p>Thank you for completing this part of the session!</p>
                <p>When you click next, your data will be uploaded to the secure server. This may take up to two minutes. Please don't close or refresh your browser at this time.</p>`,
            on_finish: endExperiment
        },
        resume_message: [
            `<p><b>Welcome back!</b></p><p>You will continue from where you left off.</p>`
        ]
    },
    gng: {
        start_message: [
            `<p><b>Next: the robot factory</b></p>
            <p>In this game you will decide which robots to repair. As before, it is fast-paced and making mistakes is completely expected.</p>`
        ],
        end_message: {
            message: `<p>Thank you for completing this part of the session!</p>
                <p>When you click next, your data will be uploaded to the secure server. This may take up to two minutes. Please don't close or refresh your browser at this time.</p>`,
            on_finish: endExperiment
        },
        resume_message: [
            `<p><b>Welcome back!</b></p><p>You will continue from where you left off.</p>`
        ]
    }
}
