var jsPsychRobotInstructions = (function (jspsych) {
    "use strict";

    /** See the note on the copy in plugin-robot-gng.js. */
    function robotPaletteStyle(palette) {
        if (!palette) return '';
        return ' style="' +
            '--rf-robot-body: ' + palette.body + ';' +
            '--rf-robot-limb: ' + palette.limb + ';' +
            '--rf-robot-foot: ' + palette.foot + ';"';
    }

    const info = {
        name: "robot-instructions",
        version: "0.1.0",
        parameters: {
            /** One entry per page of instructions */
            pages: {
                type: jspsych.ParameterType.HTML_STRING,
                default: undefined,
                array: true
            },
            /** Rune to show on the robot's chestplate, one entry per page. Blank hides it. */
            robot_runes: {
                type: jspsych.ParameterType.STRING,
                default: [],
                array: true
            },
            /** Scanner colour, one entry per page. Defaults to fully transparent (light off). */
            scanner_colors: {
                type: jspsych.ParameterType.STRING,
                default: [],
                array: true
            },
            /** Rune font to draw the runes in: 'elianto', 'bacs1' or 'bacs2' */
            rune_set: {
                type: jspsych.ParameterType.STRING,
                default: "elianto"
            },
            /** Robot palette for this session: `{body, limb, foot}` CSS colours */
            robot_palette: {
                type: jspsych.ParameterType.OBJECT,
                default: null
            },
            /** Key that advances a page */
            key_forward: {
                type: jspsych.ParameterType.KEY,
                default: "ArrowRight"
            },
            /** Key that goes back a page */
            key_backward: {
                type: jspsych.ParameterType.KEY,
                default: "ArrowLeft"
            },
            /** Label on the back button */
            button_label_previous: {
                type: jspsych.ParameterType.STRING,
                default: "Previous"
            },
            /** Label on the forward button */
            button_label_next: {
                type: jspsych.ParameterType.STRING,
                default: "Next"
            }
        },
        data: {
            /** Page index and dwell time for each page view, as a JSON string */
            view_history: {
                type: jspsych.ParameterType.STRING
            },
            /** Time spent on the whole instruction trial */
            rt: {
                type: jspsych.ParameterType.INT
            }
        }
    };

    /**
     * **robot-instructions**
     *
     * Paged instructions for the Robot Factory go/no-go task, drawn inside the factory scene so
     * the participant reads about the robot, the scanner light and the rune while looking at
     * them. Pages can set the rune and the scanner colour, which is how the instructions
     * introduce the safe and dangerous cues.
     *
     * Ported to jsPsych 8 from Sam Zorowitz's `pit-instructions` plugin in nivlab/RobotFactory
     * (study02-jspsych branch). The instruction card is anchored to the bottom of the screen
     * rather than hung off the machine front, so it survives a phone in landscape; see styles.css.
     *
     * @author Sam Zorowitz (original), ported for the RELMED battery
     */
    class RobotInstructionsPlugin {
        constructor(jsPsych) {
            this.jsPsych = jsPsych;
        }

        trial(display_element, trial) {

            display_element.innerHTML = this.create_stimulus(trial);

            var current_page = 0;
            var view_history = [];
            var start_time = performance.now();
            var last_page_update_time = start_time;

            // Pad the per-page arrays out to the number of pages
            var robot_runes = [];
            var scanner_colors = [];
            for (var i = 0; i < trial.pages.length; i++) {
                robot_runes.push(trial.robot_runes[i] == undefined ? '' : trial.robot_runes[i]);
                scanner_colors.push(trial.scanner_colors[i] == undefined ? '#FFFFFF00' : trial.scanner_colors[i]);
            }

            var textEl = display_element.querySelector('.rf-instructions-text');
            var runeEl = display_element.querySelector('.rf-rune');
            var lightEl = display_element.querySelector('.rf-scanner-light');
            var backBtn = display_element.querySelector('#rf-instructions-back');
            var nextBtn = display_element.querySelector('#rf-instructions-next');

            var show_current_page = function () {
                textEl.innerHTML = '<p>' + trial.pages[current_page] + '</p>';
                runeEl.innerHTML = robot_runes[current_page];
                lightEl.style.borderBottomColor = scanner_colors[current_page];
                backBtn.disabled = (current_page === 0);
            };

            var add_current_page_to_view_history = function () {
                var current_time = performance.now();
                view_history.push({
                    page_index: current_page,
                    viewing_time: current_time - last_page_update_time
                });
                last_page_update_time = current_time;
            };

            var end_trial = () => {
                this.jsPsych.pluginAPI.cancelAllKeyboardResponses();
                backBtn.removeEventListener('click', back);
                nextBtn.removeEventListener('click', next);

                this.jsPsych.finishTrial({
                    view_history: JSON.stringify(view_history),
                    rt: Math.round(performance.now() - start_time)
                });
            };

            var next = function () {
                add_current_page_to_view_history();
                current_page++;
                if (current_page >= trial.pages.length) {
                    end_trial();
                } else {
                    show_current_page();
                }
            };

            var back = function () {
                if (current_page === 0) return;
                add_current_page_to_view_history();
                current_page--;
                show_current_page();
            };

            backBtn.addEventListener('click', back);
            nextBtn.addEventListener('click', next);

            show_current_page();

            // Reinstated after every keypress rather than left persistent, so holding a key down
            // cannot skip several pages at once.
            var after_response = (info) => {
                this.jsPsych.pluginAPI.getKeyboardResponse({
                    callback_function: after_response,
                    valid_responses: [trial.key_forward, trial.key_backward],
                    rt_method: 'performance',
                    persist: false,
                    allow_held_key: false
                });

                if (this.jsPsych.pluginAPI.compareKeys(info.key, trial.key_backward)) {
                    back();
                } else if (this.jsPsych.pluginAPI.compareKeys(info.key, trial.key_forward)) {
                    next();
                }
            };

            this.jsPsych.pluginAPI.getKeyboardResponse({
                callback_function: after_response,
                valid_responses: [trial.key_forward, trial.key_backward],
                rt_method: 'performance',
                persist: false,
                allow_held_key: false
            });
        }

        create_stimulus(trial) {
            // rf-static freezes the conveyor and stops the rune fading in: nothing is arriving
            // down the line while the participant reads.
            var html = '<div class="rf-scene rf-static"' + robotPaletteStyle(trial.robot_palette) + '><div class="rf-factory-wrap">';

            html += '<div class="rf-machine-back"></div>';
            html += '<div class="rf-conveyor"></div>';
            html += '<div class="rf-shadows"></div>';

            html += '<div class="rf-robot">';
            html += '<div class="rf-antenna"></div>';
            html += '<div class="rf-head"></div>';
            html += '<div class="rf-torso">';
            html += '<div class="rf-left"></div>';
            html += '<div class="rf-right"></div>';
            html += '<div class="rf-rune" set="' + trial.rune_set + '"></div></div>';
            html += '<div class="rf-foot"></div></div>';

            html += '<div class="rf-scanner-light"></div>';

            html += '<div class="rf-machine-front"></div>';
            html += '<div class="rf-machine-top"></div>';

            html += '</div>';  // close .rf-factory-wrap

            html += '<div class="rf-overlay">';
            html += '<div class="rf-instructions-box"><div class="rf-instructions-text"></div></div>';
            html += '<div class="rf-nav">';
            html += '<button id="rf-instructions-back" class="jspsych-btn" disabled>&lt; ' + trial.button_label_previous + '</button>';
            html += '<button id="rf-instructions-next" class="jspsych-btn">' + trial.button_label_next + ' &gt;</button>';
            html += '</div></div>';

            html += '</div>';  // close .rf-scene

            return html;
        }

        simulate(trial, simulation_mode, simulation_options, load_callback) {
            if (simulation_mode == 'data-only') {
                load_callback();
                this.simulate_data_only(trial, simulation_options);
            }
            if (simulation_mode == 'visual') {
                this.simulate_visual(trial, simulation_options, load_callback);
            }
        }

        create_simulation_data(trial, simulation_options) {
            var default_data = {
                view_history: JSON.stringify(trial.pages.map(function (_, i) {
                    return { page_index: i, viewing_time: 200 };
                })),
                rt: 200 * trial.pages.length
            };
            return this.jsPsych.pluginAPI.mergeSimulationData(default_data, simulation_options);
        }

        simulate_data_only(trial, simulation_options) {
            this.jsPsych.finishTrial(this.create_simulation_data(trial, simulation_options));
        }

        simulate_visual(trial, simulation_options, load_callback) {
            var display_element = this.jsPsych.getDisplayElement();
            this.trial(display_element, trial);
            load_callback();

            // Click through the pages so the run advances and every page gets painted
            var delay = 0;
            for (var i = 0; i < trial.pages.length; i++) {
                delay += 100;
                this.jsPsych.pluginAPI.setTimeout(function () {
                    var btn = display_element.querySelector('#rf-instructions-next');
                    if (btn) btn.click();
                }, delay);
            }
        }
    }
    RobotInstructionsPlugin.info = info;

    return RobotInstructionsPlugin;
})(jsPsychModule);
