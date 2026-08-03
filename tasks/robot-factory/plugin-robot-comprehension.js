var jsPsychRobotComprehension = (function (jspsych) {
    "use strict";

    const info = {
        name: "robot-comprehension",
        version: "0.1.0",
        parameters: {
            /** Question text, one entry per question */
            prompts: {
                type: jspsych.ParameterType.HTML_STRING,
                default: undefined,
                array: true
            },
            /** Answer options, one array per question */
            options: {
                type: jspsych.ParameterType.HTML_STRING,
                default: undefined,
                array: true
            },
            /** Correct answer for each question, matching one of that question's options */
            correct: {
                type: jspsych.ParameterType.STRING,
                default: undefined,
                array: true
            },
            /** Text above the questions */
            preamble: {
                type: jspsych.ParameterType.HTML_STRING,
                default: "To continue, please answer the questions below:"
            },
            /** Label on the submit button */
            button_label: {
                type: jspsych.ParameterType.STRING,
                default: "Continue"
            }
        },
        data: {
            /** The answer given to each question, in order */
            responses: {
                type: jspsych.ParameterType.ARRAY
            },
            /** How many answers were wrong */
            num_errors: {
                type: jspsych.ParameterType.INT
            },
            /** Whether every answer was correct */
            all_correct: {
                type: jspsych.ParameterType.BOOL
            },
            /** Time from the questions appearing to submission */
            rt: {
                type: jspsych.ParameterType.INT
            }
        }
    };

    /**
     * **robot-comprehension**
     *
     * Multiple-choice comprehension check for the Robot Factory go/no-go task, shown as a card
     * over the factory scene. Reports how many answers were wrong rather than blocking, so the
     * calling timeline decides whether to re-run the instructions (see instructions.js).
     *
     * Ported to jsPsych 8 from Sam Zorowitz's `pit-comprehension` plugin in nivlab/RobotFactory
     * (study02-jspsych branch).
     *
     * @author Sam Zorowitz (original), ported for the RELMED battery
     */
    class RobotComprehensionPlugin {
        constructor(jsPsych) {
            this.jsPsych = jsPsych;
        }

        trial(display_element, trial) {

            display_element.innerHTML = this.create_stimulus(trial);

            var start_time = performance.now();
            var form = display_element.querySelector('#rf-comprehension-form');
            var errorEl = display_element.querySelector('#rf-comprehension-error');

            var submitHandler = (event) => {
                event.preventDefault();

                var responses = [];
                var num_errors = 0;

                for (var i = 0; i < trial.prompts.length; i++) {
                    var checked = form.querySelector('input[name="rf-q-' + i + '"]:checked');
                    if (!checked) {
                        // `required` is not enough on its own: some mobile browsers skip native
                        // validation messages for radios inside a scrolling card.
                        errorEl.innerHTML = 'Please answer every question before continuing.';
                        return;
                    }
                    responses.push(checked.value);
                    if (trial.correct[i] != checked.value) {
                        num_errors++;
                    }
                }

                form.removeEventListener('submit', submitHandler);

                this.jsPsych.finishTrial({
                    responses: responses,
                    num_errors: num_errors,
                    all_correct: num_errors === 0,
                    rt: Math.round(performance.now() - start_time)
                });
            };

            form.addEventListener('submit', submitHandler);
        }

        create_stimulus(trial) {
            var html = '<div class="rf-scene rf-static"><div class="rf-factory-wrap">';

            html += '<div class="rf-machine-back"></div>';
            html += '<div class="rf-conveyor"></div>';
            html += '<div class="rf-shadows"></div>';
            html += '<div class="rf-machine-front"></div>';
            html += '<div class="rf-machine-top"></div>';

            html += '</div>';  // close .rf-factory-wrap

            html += '<div class="rf-comprehension-box">';
            html += '<div class="rf-preamble"><h4>' + trial.preamble + '</h4></div>';
            html += '<form id="rf-comprehension-form">';
            html += '<p id="rf-comprehension-error" class="rf-comprehension-error"></p>';

            for (var i = 0; i < trial.prompts.length; i++) {
                html += '<div class="rf-question">';
                html += '<p class="rf-question-text">' + trial.prompts[i] + '</p>';

                for (var j = 0; j < trial.options[i].length; j++) {
                    var id = 'rf-q-' + i + '-' + j;
                    html += '<div class="rf-option">';
                    html += '<input type="radio" name="rf-q-' + i + '" id="' + id + '" value="' + trial.options[i][j] + '" required>';
                    html += '<label for="' + id + '">' + trial.options[i][j] + '</label>';
                    html += '</div>';
                }

                html += '</div>';
            }

            html += '<input type="submit" class="jspsych-btn rf-submit" value="' + trial.button_label + '">';
            html += '</form></div>';

            html += '</div>';  // close .rf-scene

            return html;
        }

        create_simulation_data(trial, simulation_options) {
            // Answer correctly by default, so a simulated run passes the check and proceeds into
            // the task rather than looping the instructions.
            var default_data = {
                responses: trial.correct.slice(),
                num_errors: 0,
                all_correct: true,
                rt: 1000
            };
            return this.jsPsych.pluginAPI.mergeSimulationData(default_data, simulation_options);
        }

        simulate(trial, simulation_mode, simulation_options, load_callback) {
            if (simulation_mode == 'data-only') {
                load_callback();
                this.jsPsych.finishTrial(this.create_simulation_data(trial, simulation_options));
            }
            if (simulation_mode == 'visual') {
                var data = this.create_simulation_data(trial, simulation_options);
                var display_element = this.jsPsych.getDisplayElement();
                this.trial(display_element, trial);
                load_callback();

                this.jsPsych.pluginAPI.setTimeout(function () {
                    // Tick the answers the simulated data says were given, then submit
                    data.responses.forEach(function (value, i) {
                        var radios = display_element.querySelectorAll('input[name="rf-q-' + i + '"]');
                        radios.forEach(function (radio) {
                            if (radio.value === value) radio.checked = true;
                        });
                    });
                    var submit = display_element.querySelector('.rf-submit');
                    if (submit) submit.click();
                }, 500);
            }
        }
    }
    RobotComprehensionPlugin.info = info;

    return RobotComprehensionPlugin;
})(jsPsychModule);
