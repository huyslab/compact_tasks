var jsPsychFishingNet = (function (jspsych) {
    "use strict";

    const info = {
        name: "fishing-net",
        version: "1.0.0",
        parameters: {
            /** Screen phase: 'spatial_only' | 'start_block' | 'trial' | 'finish_block' */
            phase: {
                type: jspsych.ParameterType.STRING,
                default: "trial"
            },
            is_practice: {
                type: jspsych.ParameterType.BOOL,
                default: false
            },
            block: {
                type: jspsych.ParameterType.INT,
                default: 1
            },
            trial_in_block: {
                type: jspsych.ParameterType.INT,
                default: 1
            },
            total_trial_number: {
                type: jspsych.ParameterType.INT,
                default: 1
            },
            total_trials_completed: {
                type: jspsych.ParameterType.INT,
                default: 0
            },
            max_trials: {
                type: jspsych.ParameterType.INT,
                default: 100
            },
            blocks_completed: {
                type: jspsych.ParameterType.INT,
                default: 0
            },
            goal_size: {
                type: jspsych.ParameterType.FLOAT,
                default: 36
            },
            prior_bucket_item: {
                type: jspsych.ParameterType.INT,
                default: 0
            },
            prior_bucket_contents: {
                type: jspsych.ParameterType.FLOAT,
                default: 0
            },
            prior_trials_invested: {
                type: jspsych.ParameterType.INT,
                default: 0
            },
            fish_val: {
                type: jspsych.ParameterType.FLOAT,
                default: 6
            },
            octopus_val: {
                type: jspsych.ParameterType.FLOAT,
                default: 6
            },
            crab_val: {
                type: jspsych.ParameterType.FLOAT,
                default: 6
            },
            fish_x: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.2
            },
            fish_y: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.2
            },
            octopus_x: {
                type: jspsych.ParameterType.FLOAT,
                default: -0.3
            },
            octopus_y: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.1
            },
            crab_x: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.1
            },
            crab_y: {
                type: jspsych.ParameterType.FLOAT,
                default: -0.3
            },
            fish_choice_height: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.4
            },
            oct_choice_height: {
                type: jspsych.ParameterType.FLOAT,
                default: 0.1
            },
            crab_choice_height: {
                type: jspsych.ParameterType.FLOAT,
                default: -0.2
            },
            include_spatial: {
                type: jspsych.ParameterType.BOOL,
                default: true
            },
            spatial_pre_flash_ms: {
                type: jspsych.ParameterType.INT,
                default: 200
            },
            spatial_flash_ms: {
                type: jspsych.ParameterType.INT,
                default: 500
            },
            update_duration_ms: {
                type: jspsych.ParameterType.INT,
                default: 2000
            },
            /** Response deadline in ms (0 or <= 0 means self-paced) */
            response_deadline: {
                type: jspsych.ParameterType.INT,
                default: 0
            },
            warning_duration: {
                type: jspsych.ParameterType.INT,
                default: 1000
            },
            show_warning: {
                type: jspsych.ParameterType.BOOL,
                default: true
            },
            stimulus_set: {
                type: jspsych.ParameterType.STRING,
                default: "set_1"
            },
            button_label: {
                type: jspsych.ParameterType.STRING,
                default: ""
            }
        },
        data: {
            phase: { type: jspsych.ParameterType.STRING },
            stimulus_set: { type: jspsych.ParameterType.STRING },
            is_practice: { type: jspsych.ParameterType.BOOL },
            block: { type: jspsych.ParameterType.INT },
            trial_in_block: { type: jspsych.ParameterType.INT },
            total_trial_number: { type: jspsych.ParameterType.INT },
            goal_size: { type: jspsych.ParameterType.FLOAT },
            fish_val: { type: jspsych.ParameterType.FLOAT },
            octopus_val: { type: jspsych.ParameterType.FLOAT },
            crab_val: { type: jspsych.ParameterType.FLOAT },
            fish_choice_height: { type: jspsych.ParameterType.FLOAT },
            oct_choice_height: { type: jspsych.ParameterType.FLOAT },
            crab_choice_height: { type: jspsych.ParameterType.FLOAT },
            prior_bucket_item: { type: jspsych.ParameterType.INT },
            prior_bucket_contents: { type: jspsych.ParameterType.FLOAT },
            prior_trials_invested: { type: jspsych.ParameterType.INT },
            choice: { type: jspsych.ParameterType.INT },
            chosen_creature: { type: jspsych.ParameterType.STRING },
            chosen_offer: { type: jspsych.ParameterType.FLOAT },
            switch_trial: { type: jspsych.ParameterType.INT },
            bucket_item: { type: jspsych.ParameterType.INT },
            bucket_contents: { type: jspsych.ParameterType.FLOAT },
            net_completed: { type: jspsych.ParameterType.BOOL },
            trials_invested: { type: jspsych.ParameterType.INT },
            rt: { type: jspsych.ParameterType.INT },
            pointer_type: { type: jspsych.ParameterType.STRING },
            response_deadline_warning: { type: jspsych.ParameterType.BOOL },
            include_spatial: { type: jspsych.ParameterType.BOOL },
            spatial_go_rt: { type: jspsych.ParameterType.INT },
            spatial_missed_probes: { type: jspsych.ParameterType.INT },
            spatial_probes: { type: jspsych.ParameterType.OBJECT },
            spatial_goal_error: { type: jspsych.ParameterType.FLOAT },
            spatial_alt_mean_error: { type: jspsych.ParameterType.FLOAT },
            spatial_goal_rt: { type: jspsych.ParameterType.FLOAT },
            spatial_alt_mean_rt: { type: jspsych.ParameterType.FLOAT },
            click_again_rt: { type: jspsych.ParameterType.INT },
            wrong_orientation: { type: jspsych.ParameterType.BOOL },
            wrong_orientation_times: { type: jspsych.ParameterType.OBJECT },
            viewport_width: { type: jspsych.ParameterType.INT },
            viewport_height: { type: jspsych.ParameterType.INT },
            viewport_changed: { type: jspsych.ParameterType.BOOL }
        }
    };

    /**
     * **fishing-net**
     *
     * jsPsych plugin implementing Eleanor Holton's Fishing Net goal-commitment task
     * with optional interleaved spatial working-memory attention probes.
     *
     * Supports touch/pointer tap and mouse click throughout.
     */
    class FishingNetPlugin {
        constructor(jsPsych) {
            this.jsPsych = jsPsych;
        }

        getCore() {
            if (!globalThis.FishingNetCore) {
                throw new Error("FishingNetCore is not loaded. Ensure tasks/fishing-net/utils.js is imported.");
            }
            return globalThis.FishingNetCore;
        }

        isTouchPrimary() {
            const touchCapable = (navigator.maxTouchPoints || 0) > 0;
            const finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
            return touchCapable && !finePointer;
        }

        trial(display_element, trial) {
            const core = this.getCore();
            const simulating = window.simulating || false;
            const touchMode = this.isTouchPrimary();

            // Orientation & viewport tracking (mirrors plugin-reversal.js)
            const trialOnset = performance.now();
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            let viewportChanged = false;
            const rotateOverlay = document.getElementById("rotate-overlay");
            const isRotateGateVisible = () => !!rotateOverlay && getComputedStyle(rotateOverlay).display !== "none";
            let gateVisible = isRotateGateVisible();
            let wrongOrientation = gateVisible;
            const wrongOrientationTimes = gateVisible ? [0] : [];

            let resizeDebounce = null;
            const resizeHandler = () => {
                viewportChanged = true;
                if (resizeDebounce) clearTimeout(resizeDebounce);
                resizeDebounce = setTimeout(() => {
                    const nowVisible = isRotateGateVisible();
                    if (nowVisible && !gateVisible) {
                        wrongOrientation = true;
                        wrongOrientationTimes.push(Math.round(performance.now() - trialOnset));
                    }
                    gateVisible = nowVisible;
                }, 150);
            };
            window.addEventListener("resize", resizeHandler);
            window.addEventListener("orientationchange", resizeHandler);

            // Cleanup registry
            const activeCleanups = [];
            const activeTimers = [];
            let finished = false;

            const addTimer = (fn, ms) => {
                const id = this.jsPsych.pluginAPI.setTimeout(fn, ms);
                activeTimers.push(id);
                return id;
            };

            const cleanupListeners = () => {
                while (activeCleanups.length) {
                    const fn = activeCleanups.pop();
                    try { fn(); } catch (_) {}
                }
                while (activeTimers.length) {
                    clearTimeout(activeTimers.pop());
                }
                this.jsPsych.pluginAPI.cancelAllKeyboardResponses();
            };

            const cleanupAll = () => {
                cleanupListeners();
                document.querySelectorAll("#fn-warning-temp").forEach((el) => el.remove());
                window.removeEventListener("resize", resizeHandler);
                window.removeEventListener("orientationchange", resizeHandler);
                if (resizeDebounce) {
                    clearTimeout(resizeDebounce);
                    resizeDebounce = null;
                }
            };

            const render = (viewState) => {
                display_element.innerHTML = `<div class="fn-wrapper">${core.renderFishingStageHTML({
                    isPractice: trial.is_practice,
                    stimulusSet: trial.stimulus_set,
                    blocksCompleted: trial.blocks_completed,
                    totalTrialsCompleted: trial.total_trials_completed,
                    maxTrials: trial.max_trials,
                    goalSize: trial.goal_size,
                    bucketItem: trial.prior_bucket_item,
                    bucketContents: trial.prior_bucket_contents,
                    touchMode,
                    ...viewState
                })}</div>`;
            };

            const bindProceedControl = (btnId, onProceed) => {
                let done = false;
                const trigger = (pointerType) => {
                    if (done || finished) return;
                    done = true;
                    cleanupListeners();
                    onProceed(pointerType);
                };

                const btn = document.getElementById(btnId);
                if (btn) {
                    const onClick = (e) => {
                        e.preventDefault();
                        trigger(e.pointerType || "mouse");
                    };
                    btn.addEventListener("click", onClick);
                    activeCleanups.push(() => btn.removeEventListener("click", onClick));
                }
            };

            const finishWithData = (payload) => {
                if (finished) return;
                finished = true;
                cleanupAll();
                this.jsPsych.finishTrial({
                    phase: trial.phase,
                    stimulus_set: trial.stimulus_set,
                    is_practice: trial.is_practice,
                    block: trial.block,
                    trial_in_block: trial.trial_in_block,
                    total_trial_number: trial.total_trial_number,
                    goal_size: trial.goal_size,
                    wrong_orientation: wrongOrientation,
                    wrong_orientation_times: wrongOrientationTimes,
                    viewport_width: viewportWidth,
                    viewport_height: viewportHeight,
                    viewport_changed: viewportChanged,
                    ...payload
                });
            };

            // --- Phase 1: Start Block / Finish Block ---
            if (trial.phase === "start_block") {
                const startT = performance.now();
                render({
                    phase: "start_block",
                    subphase: "start_block",
                    bucketItem: 0,
                    bucketContents: 0,
                    buttonLabel: trial.button_label || "Start fishing"
                });
                bindProceedControl("fn-start-block-btn", (pointerType) => {
                    finishWithData({
                        rt: Math.round(performance.now() - startT),
                        pointer_type: pointerType
                    });
                });
                return;
            }

            if (trial.phase === "finish_block") {
                const startT = performance.now();
                render({
                    phase: "finish_block",
                    subphase: "finish_block",
                    bucketItem: trial.prior_bucket_item,
                    bucketContents: trial.goal_size,
                    buttonLabel: trial.button_label || "Next fishing spot"
                });
                bindProceedControl("fn-finish-block-btn", (pointerType) => {
                    finishWithData({
                        rt: Math.round(performance.now() - startT),
                        pointer_type: pointerType
                    });
                });
                return;
            }

            // Shared soft deadline warning helper & trial state across spatial + choice
            let deadlineWarningShown = false;
            let spatialGoRt = null;
            let spatialMissedProbes = 0;
            let spatialProbes = [];
            let clickAgainRt = null;

            const showDeadlineWarning = (message, duration) => {
                const el = document.createElement("div");
                el.id = "fn-warning-temp";
                el.innerText = message;
                el.style.cssText =
                    "position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 9999;" +
                    "background-color: rgba(244, 206, 92, 0.94); padding: 15px 25px; border-radius: 10px;" +
                    "width: min(92vw, 440px); box-sizing: border-box;" +
                    "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;" +
                    "font-size: 22px; font-weight: 600; color: #182b4b; text-align: center;" +
                    "box-shadow: 0 8px 24px rgba(0,0,0,0.2); opacity: 0; transition: opacity 0.2s ease;";
                document.body.appendChild(el);
                el.offsetHeight;
                el.style.opacity = "1";
                setTimeout(() => {
                    el.style.opacity = "0";
                    setTimeout(() => el.remove(), 200);
                }, duration);
            };

            // --- Phase 2: Spatial Attention Sequence (shared by 'spatial_only' and 'trial') ---
            const spatialPositions = {
                1: { x: trial.fish_x, y: trial.fish_y },
                2: { x: trial.octopus_x, y: trial.octopus_y },
                3: { x: trial.crab_x, y: trial.crab_y }
            };

            const runSpatialSequence = (onComplete) => {
                const goStart = performance.now();
                render({
                    phase: trial.phase,
                    subphase: "go",
                    hideNetBar: true
                });

                bindProceedControl("fn-go-btn", () => {
                    spatialGoRt = Math.round(performance.now() - goStart);
                    const preFlashMs = simulating ? 10 : trial.spatial_pre_flash_ms;
                    const flashMs = simulating ? 15 : trial.spatial_flash_ms;

                    // Pre-flash blank ocean
                    render({
                        phase: trial.phase,
                        subphase: "flash",
                        spatialPositions,
                        showFlashCreatures: false,
                        hideNetBar: true
                    });

                    addTimer(() => {
                        // Flash creatures simultaneously for 500ms
                        render({
                            phase: trial.phase,
                            subphase: "flash",
                            spatialPositions,
                            showFlashCreatures: true,
                            hideNetBar: true
                        });

                        addTimer(() => {
                            const probeOrder = this.jsPsych.randomization.shuffle([1, 2, 3]);
                            const creatures = core.getCreatures(trial.stimulus_set);
                            let probeIdx = 0;

                            const showNextProbe = () => {
                                if (probeIdx >= probeOrder.length) {
                                    onComplete();
                                    return;
                                }
                                const creatureId = probeOrder[probeIdx];
                                render({
                                    phase: trial.phase,
                                    subphase: "recall",
                                    probeCreatureId: creatureId,
                                    probeStep: probeIdx + 1,
                                    probeTotal: probeOrder.length,
                                    hideNetBar: true
                                });

                                const arena = document.getElementById("fn-recall-arena");
                                const marker = document.getElementById("fn-click-marker");
                                const probeStart = performance.now();
                                let clicked = false;
                                let probeDeadlineTimer = null;

                                const onPointerDown = (event) => {
                                    if (clicked || finished) return;
                                    if (!event.isPrimary) return;
                                    if (event.button !== undefined && event.button !== 0) return;
                                    event.preventDefault();
                                    clicked = true;
                                    if (probeDeadlineTimer) {
                                        clearTimeout(probeDeadlineTimer);
                                        probeDeadlineTimer = null;
                                    }
                                    arena.removeEventListener("pointerdown", onPointerDown);

                                    const rect = arena.getBoundingClientRect();
                                    const clickNorm = core.arenaClientToNorm(event.clientX, event.clientY, rect);
                                    const target = spatialPositions[creatureId];
                                    const error = Math.hypot(clickNorm.x - target.x, clickNorm.y - target.y);

                                    if (marker) {
                                        const pct = core.normToArenaPct(clickNorm.x, clickNorm.y);
                                        marker.style.left = `${pct.leftPct}%`;
                                        marker.style.top = `${pct.topPct}%`;
                                        marker.hidden = false;
                                    }

                                    spatialProbes.push({
                                        creature: creatures[creatureId].key,
                                        creature_id: creatureId,
                                        probe_index: probeIdx + 1,
                                        target_x: target.x,
                                        target_y: target.y,
                                        click_x: clickNorm.x,
                                        click_y: clickNorm.y,
                                        error,
                                        rt: Math.round(performance.now() - probeStart),
                                        pointer_type: event.pointerType || "mouse"
                                    });

                                    probeIdx += 1;
                                    addTimer(showNextProbe, simulating ? 10 : 120);
                                };

                                arena.addEventListener("pointerdown", onPointerDown);
                                activeCleanups.push(() => arena.removeEventListener("pointerdown", onPointerDown));

                                if (!trial.is_practice && trial.phase === "trial" && trial.response_deadline > 0) {
                                    probeDeadlineTimer = addTimer(() => {
                                        if (clicked || finished) return;
                                        clicked = true;
                                        arena.removeEventListener("pointerdown", onPointerDown);
                                        spatialMissedProbes += 1;
                                        const target = spatialPositions[creatureId];
                                        spatialProbes.push({
                                            creature: creatures[creatureId].key,
                                            creature_id: creatureId,
                                            probe_index: probeIdx + 1,
                                            target_x: target.x,
                                            target_y: target.y,
                                            click_x: null,
                                            click_y: null,
                                            error: null,
                                            rt: null,
                                            pointer_type: null,
                                            timed_out: true
                                        });
                                        probeIdx += 1;
                                        if (trial.show_warning && !deadlineWarningShown) {
                                            deadlineWarningShown = true;
                                            showDeadlineWarning("Didn't catch a response - moving on", Math.max(400, trial.warning_duration - 200));
                                            addTimer(showNextProbe, trial.warning_duration);
                                        } else {
                                            addTimer(showNextProbe, simulating ? 10 : 80);
                                        }
                                    }, trial.response_deadline);
                                }
                            };

                            showNextProbe();
                        }, flashMs);
                    }, preFlashMs);
                });
            };

            if (trial.phase === "spatial_only") {
                runSpatialSequence(() => {
                    const summary = core.computeSpatialSummary(spatialProbes, 0);
                    finishWithData({
                        stimulus_set: trial.stimulus_set,
                        include_spatial: true,
                        spatial_go_rt: spatialGoRt,
                        spatial_missed_probes: 0,
                        spatial_probes: summary.probes,
                        spatial_goal_error: null,
                        spatial_alt_mean_error: null,
                        spatial_goal_rt: null,
                        spatial_alt_mean_rt: null,
                        rt: spatialGoRt
                    });
                });
                return;
            }

            // --- Phase 3: Decision & Update ---
            const runDecisionAndUpdate = () => {
                const options = core.getOrderedOptions(trial, trial.stimulus_set);
                render({
                    phase: "trial",
                    subphase: "decision",
                    options,
                    bannerText: trial.is_practice ? `${touchMode ? "Tap" : "Click"} a creature or its bar to catch it.` : null
                });

                const decisionOnset = performance.now();
                let decided = false;
                let decisionDeadlineTimer = null;

                const commitChoice = (choiceId, pointerType) => {
                    if (decided || finished) return;
                    decided = true;
                    if (decisionDeadlineTimer) {
                        clearTimeout(decisionDeadlineTimer);
                        decisionDeadlineTimer = null;
                    }
                    cleanupListeners();

                    const rt = choiceId === null ? null : Math.round(performance.now() - decisionOnset);
                    const offers = {
                        1: trial.fish_val,
                        2: trial.octopus_val,
                        3: trial.crab_val
                    };
                    const transition = core.stepFishingNetChoice({
                        priorBucketItem: trial.prior_bucket_item,
                        priorBucketContents: trial.prior_bucket_contents,
                        priorTrialsInvested: trial.prior_trials_invested,
                        goalSize: trial.goal_size,
                        offers,
                        choice: choiceId,
                        stimulusSet: trial.stimulus_set
                    });

                    const spatialSummary = trial.include_spatial
                        ? core.computeSpatialSummary(spatialProbes, trial.prior_bucket_item)
                        : {
                            probes: [],
                            spatial_goal_error: null,
                            spatial_alt_mean_error: null,
                            spatial_goal_rt: null,
                            spatial_alt_mean_rt: null
                        };

                    const buildResultPayload = () => ({
                        stimulus_set: trial.stimulus_set,
                        fish_val: trial.fish_val,
                        octopus_val: trial.octopus_val,
                        crab_val: trial.crab_val,
                        fish_choice_height: trial.fish_choice_height,
                        oct_choice_height: trial.oct_choice_height,
                        crab_choice_height: trial.crab_choice_height,
                        prior_bucket_item: trial.prior_bucket_item,
                        prior_bucket_contents: trial.prior_bucket_contents,
                        prior_trials_invested: trial.prior_trials_invested,
                        choice: transition.choice,
                        chosen_creature: transition.chosenCreature,
                        chosen_offer: transition.chosenOffer,
                        switch_trial: transition.switchTrial,
                        bucket_item: transition.bucketItem,
                        bucket_contents: transition.bucketContents,
                        net_completed: transition.netCompleted,
                        trials_invested: transition.trialsInvested,
                        rt,
                        pointer_type: pointerType,
                        response_deadline_warning: deadlineWarningShown,
                        include_spatial: trial.include_spatial,
                        spatial_go_rt: spatialGoRt,
                        spatial_missed_probes: spatialMissedProbes,
                        spatial_probes: spatialSummary.probes,
                        spatial_goal_error: spatialSummary.spatial_goal_error,
                        spatial_alt_mean_error: spatialSummary.spatial_alt_mean_error,
                        spatial_goal_rt: spatialSummary.spatial_goal_rt,
                        spatial_alt_mean_rt: spatialSummary.spatial_alt_mean_rt,
                        click_again_rt: clickAgainRt
                    });

                    if (choiceId === null) {
                        finishWithData(buildResultPayload());
                        return;
                    }

                    // Split the net update equally between the change and the resulting net.
                    const totalUpdateMs = simulating
                        ? (trial.is_practice ? 10 : 60)
                        : trial.update_duration_ms;
                    const stage1Ms = Math.round(totalUpdateMs / 2);
                    const stage2Ms = totalUpdateMs - stage1Ms;
                    const caughtPosition = trial.include_spatial
                        ? (spatialPositions[transition.choice] || { x: 0, y: 0 })
                        : { x: 0, y: 0 };

                    render({
                        phase: "trial",
                        subphase: "update_1",
                        totalTrialsCompleted: trial.total_trials_completed + 1,
                        bucketItem: trial.prior_bucket_item,
                        priorBucketContents: trial.prior_bucket_contents,
                        bucketContents: transition.bucketContents,
                        deltaDisplay: transition.deltaDisplay,
                        switchTrial: transition.switchTrial,
                        chosenCreatureId: transition.choice,
                        caughtPosition
                    });

                    addTimer(() => {
                        render({
                            phase: "trial",
                            subphase: "update_2",
                            totalTrialsCompleted: trial.total_trials_completed + 1,
                            bucketItem: transition.bucketItem,
                            priorBucketContents: trial.prior_bucket_contents,
                            bucketContents: transition.bucketContents,
                            deltaDisplay: transition.deltaDisplay,
                            switchTrial: transition.switchTrial,
                            chosenCreatureId: transition.choice,
                            caughtPosition
                        });

                        addTimer(() => {
                            if (transition.netCompleted || trial.total_trial_number >= trial.max_trials) {
                                finishWithData(buildResultPayload());
                                return;
                            }

                            render({
                                phase: "trial",
                                subphase: "click_again",
                                totalTrialsCompleted: trial.total_trials_completed + 1,
                                bucketItem: transition.bucketItem,
                                bucketContents: transition.bucketContents,
                                switchTrial: transition.switchTrial,
                                deltaDisplay: transition.deltaDisplay
                            });

                            const clickAgainArena = document.getElementById("fn-click-again-arena");
                            const clickAgainStart = performance.now();
                            let continued = false;
                            const onClickAgain = (e) => {
                                if (continued || finished) return;
                                e.preventDefault();
                                continued = true;
                                clickAgainRt = Math.round(performance.now() - clickAgainStart);
                                finishWithData(buildResultPayload());
                            };
                            if (clickAgainArena) {
                                clickAgainArena.addEventListener("click", onClickAgain);
                                activeCleanups.push(() => clickAgainArena.removeEventListener("click", onClickAgain));
                            } else {
                                finishWithData(buildResultPayload());
                            }
                        }, stage2Ms);
                    }, stage1Ms);
                };

                // Pointer & keyboard-button listeners on each creature offer row
                const rowButtons = Array.from(display_element.querySelectorAll(".fn-option-row"));
                rowButtons.forEach((btn) => {
                    const creatureId = parseInt(btn.dataset.creatureId, 10);
                    const onPointerDown = (e) => {
                        if (!e.isPrimary) return;
                        if (e.button !== undefined && e.button !== 0) return;
                        e.preventDefault();
                        commitChoice(creatureId, e.pointerType || "mouse");
                    };
                    const onClick = (e) => {
                        e.preventDefault();
                        commitChoice(creatureId, e.pointerType || "keyboard");
                    };
                    btn.addEventListener("pointerdown", onPointerDown);
                    btn.addEventListener("click", onClick);
                    activeCleanups.push(() => {
                        btn.removeEventListener("pointerdown", onPointerDown);
                        btn.removeEventListener("click", onClick);
                    });
                });

                // Optional response deadline on fishing choice
                if (!trial.is_practice && trial.response_deadline > 0) {
                    decisionDeadlineTimer = addTimer(() => {
                        if (decided || finished) return;
                        if (trial.show_warning && !deadlineWarningShown) {
                            deadlineWarningShown = true;
                            cleanupListeners();
                            showDeadlineWarning("Didn't catch a response - moving on", Math.max(400, trial.warning_duration - 200));
                            addTimer(() => {
                                commitChoice(null, null);
                            }, trial.warning_duration);
                        } else {
                            commitChoice(null, null);
                        }
                    }, trial.response_deadline);
                }
            };

            if (trial.include_spatial) {
                runSpatialSequence(runDecisionAndUpdate);
            } else {
                runDecisionAndUpdate();
            }
        }

        create_simulation_data(trial, simulation_options) {
            const core = this.getCore();
            const baseSimMeta = {
                trial_in_block: trial.trial_in_block,
                total_trial_number: trial.total_trial_number,
                wrong_orientation: false,
                wrong_orientation_times: [],
                viewport_width: window.innerWidth,
                viewport_height: window.innerHeight,
                viewport_changed: false
            };
            const buildSimulatedProbes = (priorBucketItem) => {
                const creatures = core.getCreatures(trial.stimulus_set);
                const coords = {
                    1: { x: trial.fish_x, y: trial.fish_y },
                    2: { x: trial.octopus_x, y: trial.octopus_y },
                    3: { x: trial.crab_x, y: trial.crab_y }
                };
                const rawProbes = [1, 2, 3].map((id, idx) => {
                    const target = coords[id] || { x: 0, y: 0 };
                    const clickX = Number((target.x + 0.02).toFixed(4));
                    const clickY = Number((target.y - 0.015).toFixed(4));
                    return {
                        creature: creatures[id].key,
                        creature_id: id,
                        probe_index: idx + 1,
                        target_x: target.x,
                        target_y: target.y,
                        click_x: clickX,
                        click_y: clickY,
                        error: Math.hypot(clickX - target.x, clickY - target.y),
                        rt: 450 + idx * 60,
                        pointer_type: "mouse"
                    };
                });
                return core.computeSpatialSummary(rawProbes, priorBucketItem);
            };
            let defaultData;

            if (trial.phase === "start_block" || trial.phase === "finish_block") {
                defaultData = {
                    ...baseSimMeta,
                    phase: trial.phase,
                    stimulus_set: trial.stimulus_set,
                    is_practice: trial.is_practice,
                    block: trial.block,
                    goal_size: trial.goal_size,
                    rt: 120,
                    pointer_type: "mouse"
                };
            } else if (trial.phase === "spatial_only") {
                const spatialSummary = buildSimulatedProbes(0);
                defaultData = {
                    ...baseSimMeta,
                    phase: "spatial_only",
                    stimulus_set: trial.stimulus_set,
                    is_practice: trial.is_practice,
                    block: trial.block,
                    include_spatial: true,
                    spatial_go_rt: 100,
                    spatial_missed_probes: 0,
                    spatial_probes: spatialSummary.probes,
                    spatial_goal_error: null,
                    spatial_alt_mean_error: null,
                    spatial_goal_rt: null,
                    spatial_alt_mean_rt: null,
                    rt: 100
                };
            } else {
                const options = core.getOrderedOptions(trial, trial.stimulus_set);
                // Simple plausible heuristic in simulation so nets actually complete cleanly
                const offers = { 1: trial.fish_val, 2: trial.octopus_val, 3: trial.crab_val };
                let chosen = options[0].id;
                if (trial.prior_bucket_item !== 0 && offers[trial.prior_bucket_item] >= 3) {
                    chosen = trial.prior_bucket_item;
                } else {
                    const best = options.slice().sort((a, b) => b.val - a.val)[0];
                    chosen = best.id;
                }

                const transition = core.stepFishingNetChoice({
                    priorBucketItem: trial.prior_bucket_item,
                    priorBucketContents: trial.prior_bucket_contents,
                    priorTrialsInvested: trial.prior_trials_invested,
                    goalSize: trial.goal_size,
                    offers,
                    choice: chosen,
                    stimulusSet: trial.stimulus_set
                });

                const spatialSummary = trial.include_spatial
                    ? buildSimulatedProbes(trial.prior_bucket_item)
                    : {
                        probes: [],
                        spatial_goal_error: null,
                        spatial_alt_mean_error: null,
                        spatial_goal_rt: null,
                        spatial_alt_mean_rt: null
                    };

                defaultData = {
                    ...baseSimMeta,
                    phase: "trial",
                    stimulus_set: trial.stimulus_set,
                    is_practice: trial.is_practice,
                    block: trial.block,
                    goal_size: trial.goal_size,
                    fish_val: trial.fish_val,
                    octopus_val: trial.octopus_val,
                    crab_val: trial.crab_val,
                    fish_choice_height: trial.fish_choice_height,
                    oct_choice_height: trial.oct_choice_height,
                    crab_choice_height: trial.crab_choice_height,
                    prior_bucket_item: trial.prior_bucket_item,
                    prior_bucket_contents: trial.prior_bucket_contents,
                    prior_trials_invested: trial.prior_trials_invested,
                    choice: transition.choice,
                    chosen_creature: transition.chosenCreature,
                    chosen_offer: transition.chosenOffer,
                    switch_trial: transition.switchTrial,
                    bucket_item: transition.bucketItem,
                    bucket_contents: transition.bucketContents,
                    net_completed: transition.netCompleted,
                    trials_invested: transition.trialsInvested,
                    rt: 220,
                    pointer_type: "mouse",
                    response_deadline_warning: false,
                    include_spatial: trial.include_spatial,
                    spatial_go_rt: trial.include_spatial ? 80 : null,
                    spatial_missed_probes: 0,
                    spatial_probes: spatialSummary.probes,
                    spatial_goal_error: spatialSummary.spatial_goal_error,
                    spatial_alt_mean_error: spatialSummary.spatial_alt_mean_error,
                    spatial_goal_rt: spatialSummary.spatial_goal_rt,
                    spatial_alt_mean_rt: spatialSummary.spatial_alt_mean_rt,
                    click_again_rt: (transition.netCompleted || trial.total_trial_number >= trial.max_trials) ? null : 80
                };
            }

            const data = this.jsPsych.pluginAPI.mergeSimulationData(defaultData, simulation_options);
            this.jsPsych.pluginAPI.ensureSimulationDataConsistency(trial, data);
            return data;
        }

        simulate(trial, simulation_mode, simulation_options, load_callback) {
            if (simulation_mode === "data-only") {
                load_callback();
                const data = this.create_simulation_data(trial, simulation_options);
                this.jsPsych.finishTrial(data);
                return;
            }
            if (simulation_mode === "visual") {
                this.simulate_visual(trial, simulation_options, load_callback);
            }
        }

        simulate_visual(trial, simulation_options, load_callback) {
            const simData = this.create_simulation_data(trial, simulation_options);
            const display_element = this.jsPsych.getDisplayElement();

            this.trial(display_element, trial);
            load_callback();

            const dispatchPointer = (el) => {
                if (!el) return;
                const rect = el.getBoundingClientRect();
                const clientX = rect.left + rect.width * 0.5;
                const clientY = rect.top + rect.height * 0.5;
                el.dispatchEvent(new PointerEvent("pointerdown", {
                    bubbles: true,
                    isPrimary: true,
                    pointerType: "mouse",
                    button: 0,
                    clientX,
                    clientY
                }));
            };

            if (trial.phase === "start_block") {
                this.jsPsych.pluginAPI.setTimeout(() => {
                    const btn = display_element.querySelector("#fn-start-block-btn");
                    if (btn) btn.click();
                }, 15);
                return;
            }

            if (trial.phase === "finish_block") {
                this.jsPsych.pluginAPI.setTimeout(() => {
                    const btn = display_element.querySelector("#fn-finish-block-btn");
                    if (btn) btn.click();
                }, 15);
                return;
            }

            const driveDecision = () => {
                const checkDecision = () => {
                    const targetRow = display_element.querySelector(`.fn-option-row[data-creature-id="${simData.choice}"]`)
                        || display_element.querySelector(".fn-option-row");
                    if (!targetRow) {
                        this.jsPsych.pluginAPI.setTimeout(checkDecision, 20);
                        return;
                    }
                    const holdMs = trial.is_practice ? 15 : 800;
                    this.jsPsych.pluginAPI.setTimeout(() => {
                        dispatchPointer(targetRow);
                        const driveClickAgain = () => {
                            const stage = display_element.querySelector(".fn-stage");
                            if (!stage || ["go", "flash", "recall", "start_block", "finish_block"].includes(stage.dataset.subphase)) {
                                return;
                            }
                            const clickAgainEl = display_element.querySelector("#fn-click-again-arena");
                            if (clickAgainEl) {
                                clickAgainEl.click();
                                return;
                            }
                            this.jsPsych.pluginAPI.setTimeout(driveClickAgain, 20);
                        };
                        this.jsPsych.pluginAPI.setTimeout(driveClickAgain, 20);
                    }, holdMs);
                };
                checkDecision();
            };

            if (trial.phase === "spatial_only" || trial.include_spatial) {
                this.jsPsych.pluginAPI.setTimeout(() => {
                    const goBtn = display_element.querySelector("#fn-go-btn");
                    if (goBtn) goBtn.click();

                    let lastStepSeen = null;
                    let probeCount = 0;
                    const driveProbes = () => {
                        const arena = display_element.querySelector("#fn-recall-arena");
                        const stepText = arena?.querySelector(".fn-probe-step")?.textContent || null;
                        if (arena && stepText && stepText !== lastStepSeen) {
                            lastStepSeen = stepText;
                            dispatchPointer(arena);
                            probeCount += 1;
                            if (probeCount < 3) {
                                this.jsPsych.pluginAPI.setTimeout(driveProbes, 20);
                            } else if (trial.phase === "trial") {
                                driveDecision();
                            }
                        } else {
                            this.jsPsych.pluginAPI.setTimeout(driveProbes, 15);
                        }
                    };
                    this.jsPsych.pluginAPI.setTimeout(driveProbes, 35);
                }, 15);
            } else {
                driveDecision();
            }
        }
    }

    FishingNetPlugin.info = info;
    return FishingNetPlugin;
})(jsPsychModule);
