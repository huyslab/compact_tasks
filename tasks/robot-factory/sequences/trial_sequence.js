/**
 * Robot Factory go/no-go trial sequence
 *
 * Two things, both fixed and identical for every participant and every session:
 *
 * 1. `robot_gng_runsheets` - the order of robot types, ported verbatim from runsheets s00 and
 *    s03 of Sam Zorowitz's RobotFactory (study02-jspsych, app/static/js/pit-runsheets.js).
 *    One runsheet per block, 30 quartets of trials each, 120 trials per block.
 *
 *      robots[q][k]   robot type: 0 = go-to-win, 1 = no-go-to-win,
 *                     2 = go-to-avoid-losing, 3 = no-go-to-avoid-losing.
 *      stimuli[q][k]  index (0-11) of the rune worn by the robot on that trial. Which rune
 *                     each index maps to is drawn afresh per participant (see utils.js).
 *
 * 2. `robot_gng_confusing_schedule` - which trials give misleading feedback (the outcomes for
 *    the correct and incorrect action are swapped). The original drew this at random per trial
 *    at p = 0.2; here it is a fixed schedule so every participant meets the same run of
 *    misleading feedback at the same points, and differences between participants cannot come
 *    from having had an easier draw.
 *
 *    The task is divided into 24 miniblocks of 10 trials. Each entry gives the two 0-indexed
 *    positions within its miniblock that are confusing, so exactly 2 trials in every 10 are
 *    confusing - 48 of 240, the same 20% as the original, but without the clumping a random
 *    draw produces.
 *
 *    Verified properties of this schedule:
 *      - exactly 2 confusing trials in each miniblock, one in positions 0-4 and one in 5-9
 *      - across all 24 miniblocks each position is used 4 or 5 times (5 4 5 5 5 5 4 5 5 5),
 *        the flattest split possible for 48 slots over 10 positions
 *      - within each 120-trial block each position is used 2 or 3 times
 *      - no two confusing trials are ever adjacent (minimum gap 2, maximum gap 9)
 *      - mean confusing position is 4.46 in block 1 and 4.63 in block 2, against a midpoint
 *        of 4.5 - so confusing trials are not front- or back-loaded within a miniblock
 *
 *    Miniblocks align with block boundaries (12 miniblocks per 120-trial block), so a task
 *    configured for one block uses the first 12 entries and inherits the same balance.
 *
 * The same sequence is used in both sessions; what changes between them is the rune alphabet
 * (see SESSION_RUNE_SETS in utils.js), so nothing a participant learned can carry over.
 *
 * Loaded as a plain script by the API's sequence loader, so it declares globals rather than
 * exporting. Declared with var so a module that runs the task twice does not throw on
 * redeclaration.
 */

var robot_gng_runsheets = [
    {
        robots: [
            [ 3,  3,  0,  1],
            [ 0,  3,  1,  3],
            [ 1,  3,  3,  0],
            [ 1,  3,  3,  0],
            [ 3,  0,  1,  3],
            [ 0,  1,  3,  3],
            [ 1,  3,  3,  0],
            [ 3,  3,  0,  1],
            [ 2,  0,  3,  1],
            [ 1,  0,  2,  3],
            [ 2,  3,  1,  0],
            [ 0,  1,  2,  3],
            [ 2,  1,  0,  3],
            [ 0,  1,  3,  2],
            [ 1,  2,  3,  0],
            [ 2,  0,  1,  3],
            [ 0,  3,  2,  1],
            [ 0,  3,  2,  1],
            [ 0,  3,  2,  1],
            [ 2,  0,  1,  3],
            [ 3,  1,  0,  2],
            [ 0,  1,  2,  3],
            [ 2,  0,  1,  2],
            [ 2,  2,  0,  1],
            [ 0,  2,  2,  1],
            [ 0,  1,  2,  2],
            [ 2,  0,  1,  2],
            [ 0,  1,  2,  2],
            [ 0,  2,  1,  2],
            [ 2,  0,  1,  2]
        ],
        stimuli: [
            [ 0,  1,  2,  3],
            [ 2,  0,  3,  1],
            [ 3,  1,  0,  2],
            [ 3,  0,  1,  2],
            [ 0,  2,  3,  1],
            [ 2,  3,  0,  1],
            [ 3,  1,  0,  2],
            [ 1,  0,  2,  3],
            [ 4,  2,  0,  3],
            [ 3,  2,  4,  0],
            [ 4,  0,  5,  6],
            [ 6,  5,  4,  0],
            [ 4,  5,  6,  7],
            [ 6,  5,  7,  4],
            [ 5,  4,  7,  6],
            [ 4,  6,  5,  7],
            [ 6,  7,  4,  5],
            [ 6,  7,  4,  5],
            [ 8,  7,  9,  5],
            [ 9,  8,  5,  7],
            [ 7,  5,  8,  9],
            [ 8,  5,  9,  7],
            [10,  8, 11,  9],
            [10,  9,  8, 11],
            [ 8, 10,  9, 11],
            [ 8, 11,  9, 10],
            [10,  8, 11,  9],
            [ 8, 11, 10,  9],
            [ 8,  9, 11, 10],
            [10,  8, 11,  9]
        ]
    },
    {
        robots: [
            [ 1,  0,  3,  0],
            [ 1,  0,  0,  3],
            [ 0,  1,  0,  3],
            [ 0,  3,  1,  0],
            [ 0,  3,  1,  0],
            [ 3,  1,  0,  0],
            [ 0,  3,  0,  1],
            [ 0,  0,  3,  1],
            [ 0,  3,  0,  1],
            [ 3,  0,  1,  0],
            [ 2,  1,  3,  0],
            [ 1,  3,  0,  2],
            [ 3,  2,  0,  1],
            [ 0,  2,  3,  1],
            [ 2,  0,  1,  3],
            [ 1,  3,  2,  0],
            [ 2,  1,  3,  0],
            [ 3,  2,  0,  1],
            [ 1,  3,  0,  2],
            [ 3,  0,  1,  2],
            [ 2,  3,  1,  2],
            [ 3,  2,  1,  2],
            [ 2,  2,  3,  1],
            [ 1,  2,  2,  3],
            [ 2,  3,  2,  1],
            [ 2,  3,  2,  1],
            [ 2,  3,  1,  2],
            [ 2,  1,  3,  2],
            [ 2,  1,  2,  3],
            [ 3,  2,  1,  2]
        ],
        stimuli: [
            [ 0,  1,  2,  3],
            [ 0,  1,  3,  2],
            [ 3,  0,  1,  2],
            [ 1,  2,  0,  3],
            [ 1,  2,  0,  3],
            [ 2,  0,  1,  3],
            [ 3,  2,  1,  0],
            [ 3,  1,  2,  0],
            [ 4,  2,  3,  0],
            [ 2,  3,  0,  4],
            [ 5,  0,  6,  4],
            [ 0,  6,  4,  5],
            [ 6,  5,  4,  7],
            [ 4,  5,  6,  7],
            [ 5,  4,  7,  6],
            [ 7,  6,  5,  4],
            [ 5,  7,  6,  4],
            [ 6,  5,  4,  7],
            [ 7,  6,  4,  8],
            [ 6,  4,  7,  8],
            [ 8,  6,  7,  9],
            [ 6,  9,  7,  8],
            [ 9,  8, 10, 11],
            [11,  9,  8, 10],
            [ 8, 10,  9, 11],
            [ 9, 10,  8, 11],
            [ 8, 10, 11,  9],
            [ 9, 11, 10,  8],
            [ 8, 11,  9, 10],
            [10,  8, 11,  9]
        ]
    }
];

var robot_gng_confusing_schedule = [
    [2, 5],   // miniblock  1, trials   1- 10
    [4, 9],   // miniblock  2, trials  11- 20
    [3, 6],   // miniblock  3, trials  21- 30
    [1, 7],   // miniblock  4, trials  31- 40
    [0, 7],   // miniblock  5, trials  41- 50
    [3, 5],   // miniblock  6, trials  51- 60
    [4, 9],   // miniblock  7, trials  61- 70
    [1, 8],   // miniblock  8, trials  71- 80
    [2, 7],   // miniblock  9, trials  81- 90
    [3, 6],   // miniblock 10, trials  91-100
    [0, 5],   // miniblock 11, trials 101-110
    [2, 8],   // miniblock 12, trials 111-120
    [4, 6],   // miniblock 13, trials 121-130
    [2, 6],   // miniblock 14, trials 131-140
    [3, 7],   // miniblock 15, trials 141-150
    [0, 8],   // miniblock 16, trials 151-160
    [2, 8],   // miniblock 17, trials 161-170
    [4, 7],   // miniblock 18, trials 171-180
    [3, 5],   // miniblock 19, trials 181-190
    [4, 9],   // miniblock 20, trials 191-200
    [1, 5],   // miniblock 21, trials 201-210
    [0, 8],   // miniblock 22, trials 211-220
    [0, 9],   // miniblock 23, trials 221-230
    [1, 9]    // miniblock 24, trials 231-240
];
