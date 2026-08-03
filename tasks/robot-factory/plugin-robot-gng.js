var jsPsychRobotGNG = (function (jspsych) {
    "use strict";

    /**
     * Turns a `{body, limb, foot}` palette into the inline custom properties styles.css reads.
     * Returns an empty string for a missing palette, which leaves the stylesheet's grey default.
     * Duplicated in plugin-robot-instructions.js: these files are plain scripts with no shared
     * module to hang it off, and a global would be worse than six lines twice.
     */
    function robotPaletteStyle(palette) {
        if (!palette) return '';
        return ' style="' +
            '--rf-robot-body: ' + palette.body + ';' +
            '--rf-robot-limb: ' + palette.limb + ';' +
            '--rf-robot-foot: ' + palette.foot + ';"';
    }

    const info = {
        name: "robot-gng",
        version: "0.1.0",
        parameters: {
            /** Character drawn on the robot's chestplate - the cue that signals which action pays */
            robot_rune: {
                type: jspsych.ParameterType.STRING,
                default: ""
            },
            /** Which rune font to draw it in: 'elianto', 'bacs1' or 'bacs2' */
            rune_set: {
                type: jspsych.ParameterType.STRING,
                default: "elianto"
            },
            /** Colour the scanner light lands on - the Pavlovian valence cue */
            scanner_color: {
                type: jspsych.ParameterType.STRING,
                default: "#FFFFF080"
            },
            /** Colour the outcome is printed in */
            outcome_color: {
                type: jspsych.ParameterType.STRING,
                default: "#000000"
            },
            /** Robot palette for this session: `{body, limb, foot}` CSS colours */
            robot_palette: {
                type: jspsych.ParameterType.OBJECT,
                default: null
            },
            /** Outcome shown when the correct action is taken */
            outcome_correct: {
                type: jspsych.ParameterType.STRING,
                default: "+10"
            },
            /** Outcome shown when the incorrect action is taken */
            outcome_incorrect: {
                type: jspsych.ParameterType.STRING,
                default: "+1"
            },
            /** Which action pays on this trial: 'go' (repair) or 'no-go' (ignore) */
            correct_action: {
                type: jspsych.ParameterType.STRING,
                default: "go"
            },
            /** Keys that count as a go response */
            choices: {
                type: jspsych.ParameterType.KEYS,
                default: [" "]
            },
            /** Label on the touchscreen go button */
            go_button_label: {
                type: jspsych.ParameterType.STRING,
                default: "REPAIR"
            },
            /** Whether to show the touchscreen go button. Defaults to auto-detection by device. */
            show_go_button: {
                type: jspsych.ParameterType.BOOL,
                default: null
            },
            /** How long the robot takes to walk into the scanner, before responses are accepted */
            animation_duration: {
                type: jspsych.ParameterType.INT,
                default: 1500
            },
            /** Length of the response window, from the moment the rune and scanner light appear */
            trial_duration: {
                type: jspsych.ParameterType.INT,
                default: 1300
            },
            /** How long the outcome stays on the readout */
            feedback_duration: {
                type: jspsych.ParameterType.INT,
                default: 1200
            }
        },
        data: {
            /** The rune worn by the robot */
            rune: {
                type: jspsych.ParameterType.STRING
            },
            /** Rune font used */
            rune_set: {
                type: jspsych.ParameterType.STRING
            },
            /** Scanner colour presented (the Pavlovian cue) */
            scanner_color: {
                type: jspsych.ParameterType.STRING
            },
            /** Action that paid on this trial ('go' or 'no-go') */
            correct_action: {
                type: jspsych.ParameterType.STRING
            },
            /** Action the participant took ('go' or 'no-go') */
            response: {
                type: jspsych.ParameterType.STRING
            },
            /** Time from the response window opening to the go response, or null for no-go */
            rt: {
                type: jspsych.ParameterType.INT
            },
            /** Whether the action taken was the correct one */
            accuracy: {
                type: jspsych.ParameterType.BOOL
            },
            /** Outcome presented, as displayed (e.g. "+10") */
            outcome: {
                type: jspsych.ParameterType.STRING
            },
            /** Outcome presented, in points */
            outcome_points: {
                type: jspsych.ParameterType.INT
            },
            /** Best outcome available on this trial, in points */
            outcome_points_max: {
                type: jspsych.ParameterType.INT
            },
            /** Worst outcome available on this trial, in points */
            outcome_points_min: {
                type: jspsych.ParameterType.INT
            },
            /** Input modality used for the response (touch, mouse, pen, keyboard, or null) */
            pointer_type: {
                type: jspsych.ParameterType.STRING
            },
            /** Offsets (ms from the response window opening) of every press made during the
             * trial, including presses made before the window opened, which are negative */
            press_times: {
                type: jspsych.ParameterType.ARRAY
            },
            /** Number of presses made during the trial */
            total_presses: {
                type: jspsych.ParameterType.INT
            },
            /** Whether device was held in the non-preferred orientation at any point during trial */
            wrong_orientation: {
                type: jspsych.ParameterType.BOOL
            },
            /** Array of ms offsets from trial onset for each entry into wrong orientation */
            wrong_orientation_times: {
                type: jspsych.ParameterType.ARRAY
            },
            /** Viewport width at trial onset (px) */
            viewport_width: {
                type: jspsych.ParameterType.INT
            },
            /** Viewport height at trial onset (px) */
            viewport_height: {
                type: jspsych.ParameterType.INT
            },
            /** Whether viewport geometry changed (resize/orientationchange) during trial */
            viewport_changed: {
                type: jspsych.ParameterType.BOOL
            }
        }
    };

    /**
     * **robot-gng**
     *
     * jsPsych plugin for one trial of the Robot Factory orthogonalised go/no-go task: a robot
     * walks down the conveyor into a scanner, the scanner light comes on in a colour signalling
     * whether the robot is safe or dangerous, and a rune on its chestplate signals whether it
     * needs repairing. The participant either repairs it (a go response - SPACE, or the on-screen
     * button on a touchscreen) or ignores it (no-go), and an outcome appears on the readout.
     *
     * Ported to jsPsych 8 from Sam Zorowitz's `pit-trial` plugin in nivlab/RobotFactory
     * (study02-jspsych branch). Touch support, orientation/viewport logging and simulation
     * support are additions for this battery.
     *
     * @author Sam Zorowitz (original), ported for the RELMED battery
     */
    class RobotGNGPlugin {
        constructor(jsPsych) {
            this.jsPsych = jsPsych;
        }

        trial(display_element, trial) {

            // Simulation mode compresses every wait so a whole run fits in a test
            var simulating = window.simulating || false;
            var animationDuration = simulating ? 100 : trial.animation_duration;
            var trialDuration = simulating ? 200 : trial.trial_duration;
            var feedbackDuration = simulating ? 80 : trial.feedback_duration;

            var showGoButton = trial.show_go_button === null
                ? navigator.maxTouchPoints > 0
                : trial.show_go_button;

            // Response state
            var response = {
                rt: null,
                action: "no-go",
                pointer_type: null
            };

            // Every press made during the trial, as offsets from the moment the response window
            // opens. Presses made while the robot is still walking in are recorded as negative
            // offsets rather than discarded - they are the task's main impulsivity signal.
            var pressTimes = [];

            var trialOnset = performance.now();
            var windowOnset = trialOnset + animationDuration;
            var windowOpen = false;

            // Viewport geometry at trial onset
            var viewportWidth = window.innerWidth;
            var viewportHeight = window.innerHeight;
            var viewportChanged = false;

            // Orientation tracking - the rotate overlay lives in the entry HTML
            var rotateOverlay = document.getElementById('rotate-overlay');
            var isRotateGateVisible = function () {
                return !!rotateOverlay && getComputedStyle(rotateOverlay).display !== 'none';
            };
            var gateVisible = isRotateGateVisible();
            var wrongOrientation = gateVisible;
            var wrongOrientationTimes = gateVisible ? [0] : [];

            display_element.innerHTML = this.create_stimulus(trial, showGoButton);

            var scoreEl = display_element.querySelector('#rf-outcome');
            var goButton = display_element.querySelector('#rf-repair-button');

            // --- Handler and timer declarations (must precede cleanupAll) ---
            var goButtonHandler = null;
            var suppressContextMenu = null;
            var resizeHandler = null;
            var resizeDebounce = null;
            var cleaned = false;
            var cleanupAll = () => {
                if (cleaned) return;
                cleaned = true;

                if (goButton && goButtonHandler) {
                    goButton.removeEventListener('pointerdown', goButtonHandler);
                }
                if (goButton && suppressContextMenu) {
                    goButton.removeEventListener('contextmenu', suppressContextMenu);
                }
                if (resizeHandler) {
                    window.removeEventListener('resize', resizeHandler);
                    window.removeEventListener('orientationchange', resizeHandler);
                }
                if (resizeDebounce) {
                    clearTimeout(resizeDebounce);
                    resizeDebounce = null;
                }
                // Drops the pending response-window and deadline timers, so an early press
                // cannot be overtaken by the no-response branch firing during feedback.
                this.jsPsych.pluginAPI.clearAllTimeouts();
                this.jsPsych.pluginAPI.cancelAllKeyboardResponses();
            };

            var end_trial = () => {
                cleanupAll();

                var accuracy = response.action === trial.correct_action;
                var outcome = accuracy ? trial.outcome_correct : trial.outcome_incorrect;
                var correctPoints = parseInt(trial.outcome_correct, 10);
                var incorrectPoints = parseInt(trial.outcome_incorrect, 10);

                var trial_data = {
                    rune: trial.robot_rune,
                    rune_set: trial.rune_set,
                    scanner_color: trial.scanner_color,
                    correct_action: trial.correct_action,
                    response: response.action,
                    rt: response.rt,
                    accuracy: accuracy,
                    outcome: outcome,
                    outcome_points: accuracy ? correctPoints : incorrectPoints,
                    outcome_points_max: Math.max(correctPoints, incorrectPoints),
                    outcome_points_min: Math.min(correctPoints, incorrectPoints),
                    pointer_type: response.pointer_type,
                    press_times: pressTimes,
                    total_presses: pressTimes.length,
                    wrong_orientation: wrongOrientation,
                    wrong_orientation_times: wrongOrientationTimes,
                    viewport_width: viewportWidth,
                    viewport_height: viewportHeight,
                    viewport_changed: viewportChanged
                };

                // The display is deliberately left standing: jsPsych clears it in cleanupTrial
                // immediately before the next trial paints, so leaving the factory up here keeps
                // the between-trial gap to a single frame.
                this.jsPsych.finishTrial(trial_data);
            };

            // Show the outcome on the machine readout, then end the trial
            var show_feedback = () => {
                cleanupAll();

                var accuracy = response.action === trial.correct_action;
                var outcome = accuracy ? trial.outcome_correct : trial.outcome_incorrect;

                if (scoreEl) {
                    scoreEl.innerHTML = outcome;
                    scoreEl.style.color = trial.outcome_color;
                }
                if (goButton) {
                    goButton.setAttribute('data-armed', 'false');
                }

                this.jsPsych.pluginAPI.setTimeout(end_trial, feedbackDuration);
            };

            // A press is only a go response once the response window is open; before that it is
            // recorded but the robot has not been scanned yet, so the trial carries on.
            var register_press = (pointerType) => {
                var offset = Math.round(performance.now() - windowOnset);
                pressTimes.push(offset);

                if (!windowOpen || response.rt !== null) return;

                response.rt = offset;
                response.action = "go";
                response.pointer_type = pointerType;

                show_feedback();
            };

            // --- Touchscreen go button ---
            if (goButton) {
                goButtonHandler = function (event) {
                    if (!event.isPrimary) return;      // ignore multi-touch
                    if (event.button !== 0) return;    // ignore right-click / middle-click
                    event.preventDefault();
                    register_press(event.pointerType || 'unknown');
                };
                suppressContextMenu = function (e) { e.preventDefault(); };
                goButton.addEventListener('pointerdown', goButtonHandler);
                goButton.addEventListener('contextmenu', suppressContextMenu);
            }

            // --- Keyboard listener, live for the whole trial so premature presses are caught ---
            this.jsPsych.pluginAPI.getKeyboardResponse({
                callback_function: function () {
                    register_press('keyboard');
                },
                valid_responses: trial.choices,
                rt_method: 'performance',
                persist: true,
                allow_held_key: false
            });

            // --- Viewport and orientation change listener ---
            resizeHandler = function () {
                viewportChanged = true;
                if (resizeDebounce) clearTimeout(resizeDebounce);
                resizeDebounce = setTimeout(function () {
                    var nowVisible = isRotateGateVisible();
                    if (nowVisible && !gateVisible) {
                        wrongOrientation = true;
                        wrongOrientationTimes.push(Math.round(performance.now() - trialOnset));
                    }
                    gateVisible = nowVisible;
                }, 150);
            };
            window.addEventListener('resize', resizeHandler);
            window.addEventListener('orientationchange', resizeHandler);

            // Open the response window once the robot is under the scanner and the rune and
            // scanner light have faded in, then close it after trial_duration.
            this.jsPsych.pluginAPI.setTimeout(() => {
                windowOpen = true;
                windowOnset = performance.now();
                if (goButton) goButton.setAttribute('data-armed', 'true');

                this.jsPsych.pluginAPI.setTimeout(() => {
                    // No press: the no-go response stands
                    show_feedback();
                }, trialDuration);
            }, animationDuration);
        }

        create_stimulus(trial, showGoButton) {
            // The scanner colour is the trial's Pavlovian cue, so the keyframes that fade the
            // light up to it have to be written per trial.
            var css =
                '<style>' +
                '@keyframes rf-pavlovian {' +
                '0% {border-bottom-color: rgba(0, 0, 0, 0);}' +
                '90% {border-bottom-color: rgba(0, 0, 0, 0);}' +
                '100% {border-bottom-color: ' + trial.scanner_color + ';}' +
                '}' +
                '#rf-scanner-light {' +
                'border-bottom-color: ' + trial.scanner_color + ';' +
                'animation: rf-pavlovian ' + (window.simulating ? 100 : trial.animation_duration) + 'ms;' +
                '}' +
                '</style>';

            var html = css + '<div class="rf-scene"' + robotPaletteStyle(trial.robot_palette) + '><div class="rf-factory-wrap">';

            // Factory machine parts (back)
            html += '<div class="rf-machine-back"></div>';
            html += '<div class="rf-conveyor"></div>';
            html += '<div class="rf-shadows"></div>';

            // Robot walking in
            html += '<div class="rf-robot" status="active">';
            html += '<div class="rf-antenna"></div>';
            html += '<div class="rf-head"></div>';
            html += '<div class="rf-torso">';
            html += '<div class="rf-left"></div>';
            html += '<div class="rf-right"></div>';
            html += '<div class="rf-rune" set="' + trial.rune_set + '">' + trial.robot_rune + '</div></div>';
            html += '<div class="rf-foot"></div></div>';

            // The previous robot leaving, which is what sells the conveyor as continuous
            html += '<div class="rf-robot" status="hidden">';
            html += '<div class="rf-antenna"></div>';
            html += '<div class="rf-head"></div>';
            html += '<div class="rf-torso">';
            html += '<div class="rf-left"></div>';
            html += '<div class="rf-right"></div>';
            html += '<div class="rf-rune"></div></div>';
            html += '<div class="rf-foot"></div></div>';

            // Scanner light
            html += '<div id="rf-scanner-light" class="rf-scanner-light"></div>';

            // Factory machine parts (front), including the outcome readout
            html += '<div class="rf-machine-front">';
            html += '<div class="rf-score-container"><div class="rf-score" id="rf-outcome"></div></div>';
            html += '</div>';
            html += '<div class="rf-machine-top"></div>';

            html += '</div>';  // close .rf-factory-wrap

            if (showGoButton) {
                html += '<button id="rf-repair-button" class="rf-repair-button" data-armed="false">' +
                    trial.go_button_label + '</button>';
            }

            html += '</div>';  // close .rf-scene

            return html;
        }

        create_simulation_data(trial, simulation_options) {
            // Half go, half no-go, so simulated runs exercise both branches
            var made_response = Math.random() < 0.5;
            var rt = made_response
                ? Math.round(this.jsPsych.randomization.sampleExGaussian(400, 50, 1 / 150, true))
                : null;
            var action = made_response ? "go" : "no-go";
            var accuracy = action === trial.correct_action;
            var outcome = accuracy ? trial.outcome_correct : trial.outcome_incorrect;
            var correctPoints = parseInt(trial.outcome_correct, 10);
            var incorrectPoints = parseInt(trial.outcome_incorrect, 10);

            var default_data = {
                rune: trial.robot_rune,
                rune_set: trial.rune_set,
                scanner_color: trial.scanner_color,
                correct_action: trial.correct_action,
                response: action,
                rt: rt,
                accuracy: accuracy,
                outcome: outcome,
                outcome_points: accuracy ? correctPoints : incorrectPoints,
                outcome_points_max: Math.max(correctPoints, incorrectPoints),
                outcome_points_min: Math.min(correctPoints, incorrectPoints),
                pointer_type: made_response ? 'keyboard' : null,
                press_times: made_response ? [rt] : [],
                total_presses: made_response ? 1 : 0,
                wrong_orientation: false,
                wrong_orientation_times: [],
                viewport_width: window.innerWidth,
                viewport_height: window.innerHeight,
                viewport_changed: false
            };

            var data = this.jsPsych.pluginAPI.mergeSimulationData(default_data, simulation_options);
            return data;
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

        simulate_data_only(trial, simulation_options) {
            var data = this.create_simulation_data(trial, simulation_options);
            this.jsPsych.finishTrial(data);
        }

        simulate_visual(trial, simulation_options, load_callback) {
            var data = this.create_simulation_data(trial, simulation_options);

            var display_element = this.jsPsych.getDisplayElement();
            this.trial(display_element, trial);
            load_callback();

            if (data.rt !== null) {
                // The response window only opens once the robot is in the scanner, so the
                // simulated press has to wait for it too.
                var animationDuration = window.simulating ? 100 : trial.animation_duration;
                var trialDuration = window.simulating ? 200 : trial.trial_duration;
                var press_at = animationDuration + Math.min(data.rt, trialDuration - 20);
                this.jsPsych.pluginAPI.pressKey(this.jsPsych.pluginAPI.getValidKey(trial.choices), press_at);
            }
        }
    }
    RobotGNGPlugin.info = info;

    return RobotGNGPlugin;
})(jsPsychModule);
