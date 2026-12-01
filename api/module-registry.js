// A module is a collection of tasks to be completed in a single sitting.
// Each module can contain one or more tasks, and each task can have its own configuration settings.

export const ModuleRegistry = {
    full_battery: {
        name: "Full RELEMD Task Battery",
        moduleConfig: { // Settings that apply to all tasks in the module unless overridden
            session: "wk0",
            sequence: "wk0"
        }, 
        elements: [
            { type: "instructions", config: { text: "start_message" } },
            { type: "task", name: "medication_questionnaire" },
            { type: "task", name: "reversal"},
            { type: "task", name: "acceptability_judgment", config: { task_name: "reversal", game_description: "squirrel game" } },
            { type: "task", name: "max_press_test" },
            { type: "task", name: "pavlovian_lottery" },
            { type: "task", name: "PILT" },
            { type: "task", name: "acceptability_judgment", config: { task_name: "PILT", game_description: "card choosing game" } },
            { type: "task", name: "vigour" },
            { type: "task", name: "acceptability_judgment", config: { task_name: "vigour", game_description: "piggy-bank game" } },
            { type: "task", name: "PIT"},
            { type: "task", name: "acceptability_judgment", config: { task_name: "PIT", game_description: "piggy-bank game in cloudy space" } },
            { type: "task", name: "vigour_test"},
            { type: "task", name: "post_PILT_test"},
            { type: "instructions", config: { text: "break_message" } },
            { type: "task", name: "control"},
            { type: "task", name: "acceptability_judgment", config: { task_name: "control", game_description: "shipping game" } },
            { type: "instructions", config: { text: "break_message" } },
            { type: "task", name: "WM" },
            { type: "task", name: "post_WM_test"},
            { type: "task", name: "acceptability_judgment", config: { task_name: "wm", game_description: "one-card game you just completed" } },
            { type: "task", name: "open_text" },
            { type: "task", name: "delay_discounting" },
            { type: "bonus" },
            { type: "instructions", config: { text: "end_message" } },
        ],
        max_bonus: 5.0,
        min_prop_bonus: 0.6
    },
    // CoMPACT's practice session (ethics amendment 1): about fifteen minutes, run as one task
    // from the website before someone decides whether to take part. Based on RELMED trial 1's
    // screening session, with the control task replaced by a short, easy go/no-go.
    practice: {
        name: "Practice Module",
        moduleConfig: { // Settings that apply to all tasks in the module unless overridden
            session: "practice",
            sequence: "practice"
        },
        elements: [
            { type: "instructions", config: { text: "start_message" } },
            { type: "task", name: "max_press_test" },
            { type: "task", name: "PILT", config: { present_pavlovian: false } },
            { type: "task", name: "acceptability_judgment", config: { task_name: "PILT", game_description: "card choosing game" } },
            { type: "task", name: "reversal", config: { n_trials: 50 } },
            { type: "task", name: "acceptability_judgment", config: { task_name: "reversal", game_description: "squirrel game" } },
            { type: "instructions", config: { text: "before_robot_gng" } },
            { type: "task", name: "robot_gng", config: { n_blocks: 1, min_practice_attempts: 2 } },
            { type: "task", name: "acceptability_judgment", config: { task_name: "robot_gng", game_description: "robot factory game" } },
            { type: "instructions", config: { text: "end_message" } }
        ]
    },
    // CoMPACT study session, first module: RELMED trial 1's "pilt-to-test" session.
    pilt_to_test: {
        name: "PILT to test",
        // Default only: experiment.html sets session and sequence from the website's session label
        moduleConfig: {
            session: "wk0",
            sequence: "wk0"
        },
        elements: [
            { type: "instructions", config: { text: "start_message" } },
            { type: "task", name: "max_press_test" },
            { type: "task", name: "pavlovian_lottery" },
            { type: "task", name: "PILT" },
            { type: "task", name: "acceptability_judgment", config: { task_name: "PILT", game_description: "card choosing game" } },
            { type: "task", name: "vigour" },
            { type: "task", name: "acceptability_judgment", config: { task_name: "vigour", game_description: "piggy-bank game" } },
            { type: "task", name: "PIT" },
            { type: "task", name: "acceptability_judgment", config: { task_name: "PIT", game_description: "piggy-bank game in cloudy space" } },
            { type: "task", name: "vigour_test" },
            { type: "task", name: "post_PILT_test" },
            { type: "bonus" },
            { type: "instructions", config: { text: "end_message" } }
        ],
        // Placeholder, as full_battery: the study has not set this module's bonus
        max_bonus: 5.0,
        min_prop_bonus: 0.6
    },
    // CoMPACT study session, second module: the Robot Factory go/no-go.
    gng: {
        name: "Robot Factory",
        // Default only: experiment.html sets session and sequence from the website's session label
        moduleConfig: {
            session: "wk0",
            sequence: "wk0"
        },
        elements: [
            { type: "instructions", config: { text: "start_message" } },
            { type: "task", name: "robot_gng" },
            { type: "task", name: "acceptability_judgment", config: { task_name: "robot_gng", game_description: "robot factory game" } },
            { type: "bonus" },
            { type: "instructions", config: { text: "end_message" } }
        ],
        // Placeholder: the study has not set this module's bonus
        max_bonus: 1.0,
        min_prop_bonus: 0.0
    }
};
