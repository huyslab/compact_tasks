/**
 * Robot Factory go/no-go - practice sequence (CoMPACT practice session).
 *
 * A short, easy version for people trying the tasks before they decide to take part. It keeps
 * the real task's instructions, comprehension check, practice robots and timing, so it prepares
 * them for what the study sessions will be like, but:
 *
 *   - 40 trials, not 240: one runsheet of 10 quartets, each quartet one robot of every type
 *     (0 = go-to-win, 1 = no-go-to-win, 2 = go-to-avoid-losing, 3 = no-go-to-avoid-losing),
 *     shown in a random order within the quartet.
 *   - 4 runes, not 12: stimulus k is always robot type k, so there is one rune per type to learn.
 *   - No misleading feedback: the confusing-feedback schedule is empty, so the correct action
 *     always gives the better outcome.
 *
 * The practice session uses its own rune alphabet (see SESSION_RUNE_SETS in utils.js), which the
 * study sessions never use, so nothing learned here carries into them.
 */

const robot_gng_runsheets = [
    {
        robots: Array.from({ length: 10 }, () => [0, 1, 2, 3]),
        stimuli: Array.from({ length: 10 }, () => [0, 1, 2, 3])
    }
];

// Empty: no trial gives misleading feedback.
const robot_gng_confusing_schedule = [];
