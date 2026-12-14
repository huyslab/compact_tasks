/**
 * Fishing Net Task — Core Logic, SVG Assets & Shared Stage Renderer
 *
 * Pure ES module (no DOM dependencies at import time) so it can be imported by
 * timeline/instructions code, registered onto globalThis.FishingNetCore for the
 * jsPsych plugin, and tested directly under Node.
 */

// PsychoJS spatial_weight = 42 across norm [-1, +1] (width 2.0) -> 84 units across full stage width
export const SCALE_MAX_UNITS = 84;

export const FISHING_NET_DEFAULTS = {
    task_name: 'fishing_net',
    n_trials: 100,
    sequence: 'schedule_03',
    stimulus_set: 'set_1',
    spatial_task_interval: 0,
    enforce_response_deadline: true,
    include_instructions: true,
    n_practice_trials: 12,
    max_instruction_fails: 3,
    preferredOrientation: 'landscape'
};

export const ALL_FISHING_NET_SCHEDULES = [
    'schedule_01',
    'schedule_02',
    'schedule_03',
    'schedule_05'
];

export const STIMULUS_SETS = {
    set_1: {
        1: { id: 1, key: 'fish', label: 'Fish', plural: 'fish', color: '#de6ef8' },
        2: { id: 2, key: 'octopus', label: 'Octopus', plural: 'octopuses', color: '#ea3323' },
        3: { id: 3, key: 'crab', label: 'Crab', plural: 'crabs', color: '#f3b13d' }
    },
    set_2: {
        1: { id: 1, key: 'seahorse', label: 'Seahorse', plural: 'seahorses', color: '#a855f7' },
        2: { id: 2, key: 'turtle', label: 'Sea turtle', plural: 'sea turtles', color: '#14b8a6' },
        3: { id: 3, key: 'starfish', label: 'Starfish', plural: 'starfish', color: '#fb923c' }
    }
};

export const CREATURES = STIMULUS_SETS.set_1;

export const CREATURE_BY_KEY = {
    fish: STIMULUS_SETS.set_1[1],
    octopus: STIMULUS_SETS.set_1[2],
    crab: STIMULUS_SETS.set_1[3],
    seahorse: STIMULUS_SETS.set_2[1],
    turtle: STIMULUS_SETS.set_2[2],
    starfish: STIMULUS_SETS.set_2[3]
};

export function getCreatures(stimulusSet = 'set_1') {
    return STIMULUS_SETS[stimulusSet] || STIMULUS_SETS.set_1;
}

function hashParticipantSeed(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash;
}

/**
 * Resolve the schedule key from task settings and participant ID.
 * Passing `sequence: 'participant_random'` deterministically assigns 1-of-4 verified schedules
 * per participant ID so Session 1 and Session 2 receive the same schedule.
 */
export function resolveFishingNetSchedule(settings, participantId = '') {
    const seq = settings?.sequence;
    if (seq === undefined || seq === null || seq === '') return 'schedule_03';
    if (seq === 'participant_random') {
        const cleanId = String(participantId || 'default_participant').trim();
        const idx = hashParticipantSeed(`fishing_net_schedule:${cleanId}`) % ALL_FISHING_NET_SCHEDULES.length;
        return ALL_FISHING_NET_SCHEDULES[idx];
    }
    const validCustom =
        Boolean(settings?.__task?.sequences && seq in settings.__task.sequences) ||
        Boolean(globalThis.FISHING_NET_SEQUENCES && seq in globalThis.FISHING_NET_SEQUENCES);
    if (!ALL_FISHING_NET_SCHEDULES.includes(seq) && !validCustom) {
        throw new Error(
            `Invalid fishing_net sequence "${seq}". Accepted: ${ALL_FISHING_NET_SCHEDULES.join(', ')}, participant_random.`
        );
    }
    return seq;
}

/**
 * Resolve which oceanic creature set ('set_1' | 'set_2') to use.
 * Passing `stimulus_set: 'session'` maps Session 1 / Week 0 / Screening to set_1
 * and subsequent sessions to set_2.
 */
export function resolveFishingNetStimulusSet(settings, sessionLabel = '') {
    const raw = settings?.stimulus_set;
    if (raw === undefined || raw === null || raw === '') return 'set_1';
    if (raw === 'set_1' || raw === 'set_2') return raw;
    if (raw === 'session') {
        const norm = String(sessionLabel || settings?.session || '').trim().toLowerCase();
        if (['', '1', '001', 'session 1', 'session1', 'session_1', 'wk0', 'week 0', 'week0', 'screening', 'practice', 'training'].includes(norm)) {
            return 'set_1';
        }
        return 'set_2';
    }
    throw new Error(`Invalid fishing_net stimulus_set "${raw}". Accepted: set_1, set_2, session.`);
}

const NET_MESH_PATHS = `<line x1="6.7" y1="39.8" x2="55.3" y2="6.2"/><line x1="6.7" y1="60.2" x2="55.3" y2="93.8"/><line x1="5.1" y1="51.8" x2="72.5" y2="5"/><line x1="5.1" y1="48.2" x2="72.5" y2="95"/><line x1="7" y1="61.2" x2="86.2" y2="6.4"/><line x1="7" y1="38.8" x2="86.2" y2="93.6"/><line x1="11.2" y1="69.1" x2="97.6" y2="9.3"/><line x1="11.2" y1="30.9" x2="97.6" y2="90.7"/><line x1="16.9" y1="76" x2="107.5" y2="13.2"/><line x1="16.9" y1="24" x2="107.5" y2="86.8"/><line x1="24" y1="81.8" x2="116" y2="18.2"/><line x1="24" y1="18.2" x2="116" y2="81.8"/><line x1="32.5" y1="86.8" x2="123.1" y2="24"/><line x1="32.5" y1="13.2" x2="123.1" y2="76"/><line x1="42.4" y1="90.7" x2="128.8" y2="30.9"/><line x1="42.4" y1="9.3" x2="128.8" y2="69.1"/><line x1="53.8" y1="93.6" x2="133" y2="38.8"/><line x1="53.8" y1="6.4" x2="133" y2="61.2"/><line x1="67.5" y1="95" x2="134.9" y2="48.2"/><line x1="67.5" y1="5" x2="134.9" y2="51.8"/><line x1="84.7" y1="93.8" x2="133.3" y2="60.2"/><line x1="84.7" y1="6.2" x2="133.3" y2="39.8"/>`;

export const CREATURE_SVGS = {
    fish: `<svg viewBox="0 0 200 143.4" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M43.5 40.1 Q55.8 47.6 66.8 55.1 Q77.8 62.6 81.1 63.9 Q84.4 65.1 88.8 64.7 Q93.2 64.4 93.5 63.3 Q93.9 62.2 92.4 58.5 Q91 54.7 91.5 51.9 Q92 49 94.9 45.3 Q97.8 41.5 102.4 38 Q107.1 34.4 107.9 31.9 Q108.8 29.5 108.5 20.2 Q108.1 11 109.1 9.7 Q110 8.4 112 8.2 Q113.9 8 120.5 11.4 Q127.1 14.9 131.1 18.7 Q135 22.6 139.3 31.3 Q143.6 40 151.7 42.7 Q159.8 45.3 165.4 48.7 Q171 52 177.1 57.7 Q183.3 63.5 186.8 68.5 Q190.3 73.6 191.1 76 Q192 78.5 191.1 80.6 Q190.3 82.7 187.2 86.3 Q184 89.8 179.7 93 Q175.4 96.1 171 98.3 Q166.5 100.5 157.1 103 Q147.7 105.5 145.2 108.9 Q142.7 112.4 137.9 115.1 Q133.2 117.8 131.5 117.5 L129.8 117.1 L131.8 113.3 Q133.8 109.5 133.6 108 L133.5 106.6 L128.3 106.4 Q123.2 106.3 118.1 109.4 Q113.1 112.5 107.1 118.8 Q101.2 125.1 98.4 129.8 Q95.6 134.4 93.8 134.9 L92 135.4 L90.8 131.8 Q89.5 128.3 90.5 124 L91.4 119.6 L88.7 119 Q86 118.4 85.2 117.3 Q84.4 116.3 85.6 112.8 Q86.8 109.2 89.7 106.2 Q92.6 103.2 98.4 100 L104.1 96.8 L100.7 90.4 Q97.4 84 96.2 84 Q95 84.1 92.3 88.1 Q89.7 92.1 83.4 95.4 Q77.1 98.8 73.5 102 Q70 105.1 64.4 116.6 Q58.8 128 57.8 128.5 L56.9 128.9 L54.3 124.5 Q51.7 120 51.3 113.4 Q50.9 106.8 52.5 100.2 Q54.1 93.6 56.8 88.2 Q59.5 82.7 59.1 81.5 Q58.8 80.3 52.1 76.9 Q45.4 73.6 29.7 70 Q13.9 66.4 11 64.1 Q8 61.9 8 59.6 Q8 57.2 9.8 55 Q11.6 52.7 18.2 49.2 L24.7 45.7 L24.1 44.6 Q23.5 43.4 17.8 39.5 Q12 35.6 10.7 33.3 L9.4 31 L10.8 30.3 Q12.3 29.5 16.3 29.5 Q20.3 29.5 25.8 31.1 Q31.3 32.7 43.5 40.1 Z" fill="#de6ef8" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill"/></svg>`,

    octopus: `<svg viewBox="0 0 200 153.8" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M147.3 13.9 Q149.3 12.2 152.9 11.1 Q156.5 10 159.7 11.1 L163 12.3 L162.4 13.1 Q161.9 14 158.1 15.3 Q154.3 16.6 153.4 19 Q152.5 21.4 153.3 24.3 Q154.1 27.2 157.8 33.5 Q161.6 39.7 161.7 43.3 Q161.8 46.9 158.7 54.2 Q155.6 61.5 149.2 67.2 L142.8 73 L148.2 71.6 Q153.7 70.2 160.2 65.4 Q166.8 60.7 171 60 Q175.1 59.3 178.5 60.7 Q181.8 62 185.5 65.7 Q189.2 69.4 190.6 72.6 Q192 75.9 191.9 80.5 Q191.8 85.2 189.7 89.3 Q187.6 93.5 184.3 94.6 L181 95.8 L182.9 89.6 Q184.7 83.4 182.8 79.6 Q180.9 75.7 177.8 73.8 Q174.7 71.9 164 78 Q153.4 84.2 145.4 86.3 L137.4 88.4 L143.5 90 Q149.5 91.6 151.5 93.3 Q153.5 95 155.3 97.6 Q157.1 100.2 158.3 107.8 Q159.4 115.3 161.5 118 Q163.5 120.7 167.6 121 Q171.8 121.3 177.7 118.9 Q183.6 116.5 184.4 117.2 Q185.2 117.8 185 118.8 Q184.9 119.8 181.2 123.5 Q177.5 127.2 174.3 129 Q171.1 130.8 168.2 131.6 Q165.2 132.4 161 131.9 Q156.7 131.4 153 128.4 Q149.3 125.4 147.1 117.2 Q144.9 109.1 143 106.9 Q141.2 104.6 130.6 101.9 L120.1 99.1 L121.1 101 Q122.1 102.9 129.3 109.8 Q136.5 116.8 138 119.6 Q139.5 122.5 138.8 129.3 Q138.1 136.2 136.1 138.9 Q134.2 141.6 131.9 143 Q129.6 144.5 127.3 145.1 Q124.9 145.8 118.2 145.8 Q111.5 145.8 109.3 144.7 L107.1 143.6 L115.5 140.5 Q123.9 137.4 125.3 136.1 Q126.7 134.8 127.5 132.3 Q128.3 129.7 126.8 126.4 Q125.4 123.1 123.4 121.1 Q121.3 119.2 116.3 116.4 Q111.3 113.7 108.3 110.1 L105.3 106.5 L98.7 115.5 Q92.2 124.5 90.8 127.8 Q89.4 131 89.8 132.6 Q90.2 134.1 92.2 134.8 Q94.1 135.4 99.5 134.2 L104.9 132.9 L105 134.2 Q105.2 135.5 102.8 137.9 Q100.5 140.2 97.2 141.6 Q93.9 143.1 90.6 143.1 Q87.3 143.1 84.2 141.5 Q81.1 139.9 79.2 137.1 Q77.3 134.3 77.3 131.7 Q77.3 129.1 78.3 126.1 Q79.4 123.2 83.9 116.6 Q88.4 110 89.8 106.2 L91.1 102.4 L89 104.4 Q86.9 106.4 83.3 112.3 Q79.7 118.1 74.4 121.9 Q69.1 125.6 65 126.6 Q61 127.6 51 126.8 Q41 126 40 127.5 Q39 129 39.2 132.7 L39.4 136.3 L38.3 136.2 Q37.1 136.2 34.9 134.3 Q32.6 132.5 31.7 128.8 Q30.8 125 30.9 123.7 Q31.1 122.5 32.5 120.9 Q34 119.4 39.1 117.5 Q44.3 115.6 51 115.9 Q57.7 116.2 61.3 115.4 Q64.8 114.6 67.2 112.3 Q69.6 110 74 103 L78.4 96.1 L67 100.1 Q55.6 104.1 51 104.1 Q46.3 104.1 42.5 102.8 Q38.7 101.6 34.5 97.7 Q30.3 93.8 28.1 86.3 Q25.8 78.8 24 76.3 Q22.2 73.7 20.8 73.2 Q19.4 72.6 14.6 75.5 Q9.7 78.3 8.9 78 Q8.2 77.7 8.2 75.9 Q8.2 74 11.6 70 Q14.9 66 19.1 64.7 Q23.4 63.3 26 64 Q28.5 64.7 30.9 67.1 Q33.2 69.4 37 76.4 Q40.7 83.4 42.7 85.5 Q44.7 87.5 46.9 88.3 Q49.2 89.1 53.3 89.1 Q57.5 89 63.1 86.3 L68.7 83.5 L63.6 82.6 Q58.5 81.6 52.5 78.3 Q46.4 75.1 44.1 71.7 Q41.8 68.3 39.5 61.4 Q37.3 54.6 35.6 51.9 Q33.9 49.2 30 48.5 Q26.1 47.8 23.8 48.5 Q21.6 49.2 15.5 53.3 Q9.4 57.4 8.7 57.2 Q8 57 8 55.4 Q8 53.8 9.4 51.5 Q10.8 49.2 13.3 46.7 Q15.8 44.1 20.1 41.6 Q24.3 39.2 30.8 39.2 Q37.4 39.2 41.5 42.4 Q45.7 45.5 52.2 54.5 Q58.7 63.5 63 65.5 Q67.2 67.5 72.5 67.6 L77.8 67.8 L77.5 65.4 Q77.2 63.1 72.4 58.5 Q67.6 53.9 65 49 Q62.5 44.2 62.5 39.3 Q62.5 34.3 64.2 29 Q66 23.7 69.5 19.5 Q73 15.2 78.2 12.4 Q83.4 9.6 87.3 8.8 Q91.3 8 99.3 8.1 Q107.3 8.3 114.5 11.8 Q121.7 15.2 124.5 18.1 Q127.4 21 129.4 25 Q131.3 29 131.8 33.3 Q132.3 37.6 131.2 42.2 Q130.1 46.7 125.3 52.1 Q120.5 57.4 118.7 60.6 Q116.9 63.9 118 65.4 Q119.1 66.9 121.3 66.9 Q123.4 66.8 131.3 61.7 Q139.2 56.5 142.7 52.3 Q146.2 48.1 147 43.8 Q147.8 39.6 145.8 29.9 Q143.7 20.1 144.5 17.9 Q145.3 15.6 147.3 13.9 Z" fill="#ea3323" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill"/></svg>`,

    crab: `<svg viewBox="0 0 200 137.7" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M134.1 110.1 Q129.2 111.6 117.5 113.3 Q105.9 115 96.2 115 Q86.5 115 78.8 113.6 Q71 112.1 68.9 114.8 Q66.7 117.5 65.1 123.6 L63.5 129.7 L61.6 124.2 Q59.8 118.7 61.5 113.6 L63.1 108.5 L61.6 107.5 L60 106.5 L57.2 109.2 Q54.4 111.9 51.8 117 Q49.1 122.2 48.3 122.5 L47.5 122.8 L47.4 117.2 Q47.4 111.6 52 106.4 Q56.5 101.1 55.6 99.3 L54.7 97.5 L52.3 99.1 Q49.9 100.7 46.2 106.2 L42.5 111.7 L42.3 107.5 Q42 103.2 44.5 99.7 Q47 96.3 50.4 94.4 Q53.7 92.6 53.5 87.1 Q53.2 81.7 54.8 75.1 L56.4 68.5 L52 66.9 Q47.7 65.4 44.4 60.9 Q41.2 56.5 34.9 57.5 Q28.6 58.5 23.3 56 Q18 53.5 15.2 50.3 Q12.5 47.1 10.2 42.3 Q8 37.5 8.4 30.7 Q8.7 23.9 9.6 22.5 Q10.5 21.2 11.6 21 Q12.7 20.9 16.3 23.6 Q19.9 26.3 25.3 28.6 Q30.7 30.9 31.7 30.1 Q32.7 29.3 33.2 27.1 Q33.7 25 34.3 17.4 L34.8 9.8 L37.9 10.1 Q40.9 10.5 44.5 12.5 Q48.1 14.5 50.4 17.3 Q52.8 20.1 55.6 27.1 Q58.3 34 57.4 39.4 Q56.5 44.9 52.3 49.7 L48.1 54.6 L50.4 57.2 Q52.6 59.8 56.1 61.3 Q59.7 62.9 62.8 60.1 Q66 57.3 73.9 53.9 L81.7 50.5 L81 45.4 Q80.2 40.3 75 38.5 Q69.7 36.7 67.1 33.4 Q64.5 30 64 26.1 Q63.5 22.1 64.6 19.1 Q65.7 16.2 69.6 12.6 Q73.4 9 80.3 8.9 Q87.2 8.8 89.3 9.6 Q91.5 10.5 93.6 12.5 Q95.6 14.5 97.3 19.1 Q99 23.6 97.3 28.1 Q95.6 32.7 90.5 35.8 Q85.4 38.8 85.8 41 Q86.3 43.2 87.9 46.3 Q89.6 49.5 102.4 49.4 L115.2 49.3 L116.6 44.4 L118.1 39.5 L114.3 38.1 Q110.6 36.7 108.7 34.9 Q106.9 33 105.3 29 Q103.7 25 104.2 21.8 Q104.6 18.7 107 15.5 Q109.4 12.3 111.8 11 Q114.3 9.7 117.9 8.9 Q121.5 8 124.7 8.5 Q127.9 9 132.4 12 Q136.8 14.9 138 20.3 Q139.2 25.7 138.4 28.3 Q137.6 30.8 135.2 33.6 Q132.8 36.4 128 38.4 Q123.3 40.3 122.8 45.3 L122.3 50.3 L128.8 52.3 Q135.3 54.3 140.3 57.9 Q145.2 61.4 147.9 60.1 Q150.6 58.7 153.4 56 L156.2 53.3 L152.5 50.1 Q148.8 46.8 147.1 43 Q145.3 39.1 145.7 33.3 Q146.1 27.4 149.1 20.8 Q152.1 14.1 155.5 11.6 Q158.9 9 160.7 8.8 L162.5 8.6 L164.4 15.9 Q166.3 23.3 168.1 25.7 L169.8 28 L172.1 27 Q174.4 26 180 20.1 L185.6 14.3 L187.2 15.7 Q188.9 17.2 190.4 21.9 Q192 26.7 192 29.2 Q192 31.7 190.4 37.2 Q188.9 42.7 187.2 45.5 Q185.6 48.3 181.6 51.4 Q177.7 54.6 170.5 54.9 Q163.3 55.2 160 59.6 Q156.6 63.9 152.5 65.7 L148.4 67.5 L150.5 73.4 Q152.6 79.4 152.8 83.7 Q153 87.9 158 89.7 Q162.9 91.4 165.2 96.5 Q167.5 101.6 167.1 102.1 L166.6 102.5 L162.9 98.9 Q159.1 95.2 155.5 93.8 L151.8 92.3 L150.6 94.6 L149.4 96.9 L152 97.5 Q154.7 98.2 158.2 100.6 Q161.8 103 163.5 107.2 Q165.2 111.4 165.1 113 L165 114.7 L160.2 110.1 Q155.4 105.6 150.6 103.5 L145.8 101.5 L145 102.6 L144.1 103.7 L148.4 107.9 Q152.6 112.1 153.4 116.2 Q154.2 120.2 153.5 123 L152.9 125.8 L150.3 121.1 Q147.7 116.3 143.3 112.5 Q139 108.6 134.1 110.1 Z" fill="#f3b13d" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill"/></svg>`,

    seahorse: `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M74 62 Q46 56 44 74 Q42 90 70 92 Z" fill="#c084fc" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><path d="M92 16 L98 9 L106 16 L114 11 L118 20 Q126 24 132 30 L150 33 Q155 34 154 39 Q153 44 148 44 L130 43 Q124 46 116 46 Q110 52 118 62 Q132 76 126 94 Q120 112 102 124 Q88 134 90 143 Q92 149 99 148 Q106 147 106 140 Q106 134 99 134 Q95 134 95 138 Q95 141 99 141 Q92 143 92 135 Q94 128 104 129 Q116 131 115 143 Q114 154 98 155 Q80 155 76 139 Q72 122 86 106 Q95 96 92 82 Q89 68 82 58 Q76 48 80 34 Q83 21 92 16 Z" fill="#a855f7" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill"/><circle cx="113" cy="30" r="3.6" fill="#1e293b"/></svg>`,

    turtle: `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M114 42 Q128 12 152 10 Q158 10 154 18 Q146 34 132 48 Z" fill="#0d9488" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><path d="M114 118 Q128 148 152 150 Q158 150 154 142 Q146 126 132 112 Z" fill="#0d9488" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><path d="M56 50 Q36 32 22 36 Q18 38 24 46 Q34 58 48 62 Z" fill="#0d9488" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><path d="M56 110 Q36 128 22 124 Q18 122 24 114 Q34 102 48 98 Z" fill="#0d9488" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><path d="M40 75 L22 80 L40 85 Z" fill="#0d9488" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><path d="M138 68 Q174 64 180 80 Q174 96 138 92 Z" fill="#0d9488" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke fill"/><circle cx="164" cy="74" r="3" fill="#1e293b"/><ellipse cx="92" cy="80" rx="54" ry="40" fill="#14b8a6" stroke="#1e293b" stroke-width="4.2" paint-order="stroke fill"/><ellipse cx="92" cy="80" rx="34" ry="23" fill="none" stroke="#1e293b" stroke-width="2.2" opacity="0.55"/><line x1="92" y1="57" x2="92" y2="103" stroke="#1e293b" stroke-width="2.2" opacity="0.55"/><line x1="58" y1="80" x2="126" y2="80" stroke="#1e293b" stroke-width="2.2" opacity="0.55"/></svg>`,

    starfish: `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M93 22 Q100 10 107 22 L118 56 Q121 61 127 60 L162 58 Q175 58 166 69 L133 91 Q128 95 131 101 L144 134 Q148 147 135 141 L105 117 Q100 113 95 117 L65 141 Q52 147 56 134 L69 101 Q72 95 67 91 L34 69 Q25 58 38 58 L73 60 Q79 61 82 56 Z" fill="#fb923c" stroke="#1e293b" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill"/><circle cx="100" cy="84" r="5" fill="#fed7aa"/><circle cx="100" cy="56" r="3.2" fill="#fed7aa"/><circle cx="126" cy="75" r="3.2" fill="#fed7aa"/><circle cx="116" cy="106" r="3.2" fill="#fed7aa"/><circle cx="84" cy="106" r="3.2" fill="#fed7aa"/><circle cx="74" cy="75" r="3.2" fill="#fed7aa"/></svg>`,

    net: `<svg viewBox="0 0 140 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="70" cy="50" rx="65" ry="45" fill="rgba(255,255,255,0.46)" stroke="rgba(71,85,105,0.68)" stroke-width="2.4"/><g stroke="rgba(71,85,105,0.52)" stroke-width="1.45" stroke-linecap="round">${NET_MESH_PATHS}</g></svg>`,

    net_back: `<svg viewBox="0 0 140 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="70" cy="50" rx="65" ry="45" fill="rgba(255,255,255,0.38)" stroke="rgba(71,85,105,0.62)" stroke-width="2.3"/><g stroke="rgba(71,85,105,0.36)" stroke-width="1.35" stroke-linecap="round">${NET_MESH_PATHS}</g></svg>`,

    net_overlay: `<svg viewBox="0 0 140 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="70" cy="50" rx="65" ry="45" fill="none" stroke="rgba(71,85,105,0.48)" stroke-width="2.1"/><g stroke="rgba(71,85,105,0.22)" stroke-width="1.2" stroke-linecap="round">${NET_MESH_PATHS}</g></svg>`,

    money_bag: `<svg viewBox="0 0 100 106" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M34 15 C30 12 27 16 30 22 L38 35 L62 35 L70 22 C73 16 70 12 66 15 C62 18 59 17 56 11 C53 6 47 6 44 11 C41 17 38 18 34 15 Z" fill="#ffe500" stroke="#1e293b" stroke-width="2.2" stroke-linejoin="round"/><path d="M36 39 C15 49 10 76 19 90 C26 99 74 99 81 90 C90 76 85 49 64 39 Z" fill="#ffe500" stroke="#1e293b" stroke-width="2.2" stroke-linejoin="round"/><rect x="35" y="33" width="30" height="7" rx="3.5" fill="#eab308" stroke="#1e293b" stroke-width="1.8"/><text x="50" y="79" text-anchor="middle" font-size="38" font-weight="900" fill="#182b4b" font-family="Arial, sans-serif">£</text></svg>`
};

/**
 * Determine whether the spatial attention subtask runs before a given 0-indexed trial.
 *
 * @param {number} totalTrialIndex - 0-based global trial index (0, 1, 2, ...)
 * @param {number|boolean|null|undefined} spatialTaskInterval - 0 = every trial, k > 0 = every k+1 trials, null/false/<0 = disabled
 * @returns {boolean}
 */
export function shouldRunSpatialTask(totalTrialIndex, spatialTaskInterval) {
    if (spatialTaskInterval === null || spatialTaskInterval === false || spatialTaskInterval === undefined) {
        return false;
    }
    const interval = Number(spatialTaskInterval);
    if (Number.isNaN(interval) || interval < 0) {
        return false;
    }
    if (interval === 0) {
        return true;
    }
    return totalTrialIndex % (Math.floor(interval) + 1) === 0;
}

/**
 * Return the 3 creature choice rows ordered top-to-bottom based on PsychoPy norm heights.
 * Higher norm value = higher on screen (0.4 = top, 0.1 = middle, -0.2 = bottom).
 *
 * @param {Object} trialRow
 * @returns {Array<{id:number, key:string, label:string, color:string, val:number, height:number, slot:string, keys:string[], keyBadge:string}>}
 */
export function getOrderedOptions(trialRow, stimulusSet = 'set_1') {
    const creatures = getCreatures(stimulusSet);
    const items = [
        {
            ...creatures[1],
            val: Number(trialRow.fish_val),
            height: trialRow.fish_choice_height ?? 0.4
        },
        {
            ...creatures[2],
            val: Number(trialRow.octopus_val),
            height: trialRow.oct_choice_height ?? 0.1
        },
        {
            ...creatures[3],
            val: Number(trialRow.crab_val),
            height: trialRow.crab_choice_height ?? -0.2
        }
    ];

    items.sort((a, b) => b.height - a.height);
    const slotNames = ['top', 'middle', 'bottom'];
    return items.map((item, idx) => ({
        ...item,
        slot: slotNames[idx]
    }));
}

// Use the same completion rule for actual catches and the bonus maximum.
function isNetFull(contents, goalSize) {
    return contents >= goalSize;
}

/**
 * Pure state-transition function for a single choice in the Fishing Net task.
 * - First trial of a block (`priorBucketItem === 0`): not a switch (`switchTrial = 0`).
 * - Switching (`choice !== priorBucketItem` when `priorBucketItem !== 0`): forfeits prior contents,
 *   new contents become `max(0, offers[choice])`.
 * - Persisting (`choice === priorBucketItem` or first trial): adds `offers[choice]`, floored at `0`.
 * - Reaching or exceeding the target completes the net.
 *
 * @param {Object} params
 * @param {number} params.priorBucketItem - 0 (empty) or 1/2/3
 * @param {number} params.priorBucketContents
 * @param {number} params.priorTrialsInvested
 * @param {number} params.goalSize
 * @param {Object} params.offers - { 1: fish_val, 2: octopus_val, 3: crab_val }
 * @param {number|null} params.choice - 1, 2, 3, or null on missed deadline
 * @returns {Object}
 */
export function stepFishingNetChoice({
    priorBucketItem,
    priorBucketContents,
    priorTrialsInvested = 0,
    goalSize,
    offers,
    choice,
    stimulusSet = 'set_1'
}) {
    if (choice === null || choice === undefined) {
        return {
            choice: null,
            chosenCreature: null,
            chosenOffer: null,
            switchTrial: null,
            bucketItem: priorBucketItem,
            bucketContents: priorBucketContents,
            deltaDisplay: 0,
            netCompleted: false,
            trialsInvested: priorTrialsInvested
        };
    }

    const creature = getCreatures(stimulusSet)[choice];
    if (!creature) {
        throw new Error(`Invalid fishing net choice: ${choice}`);
    }

    const isFirstChoiceInBlock = priorBucketItem === 0;
    const switchTrial = !isFirstChoiceInBlock && choice !== priorBucketItem ? 1 : 0;
    const chosenOffer = Number(offers[choice]);
    const rawContents = switchTrial === 1 ? chosenOffer : (priorBucketContents + chosenOffer);
    const bucketContents = Math.max(0, rawContents);

    const deltaDisplay = switchTrial === 1
        ? bucketContents
        : (chosenOffer < 0
            ? -Math.min(priorBucketContents, Math.abs(chosenOffer))
            : chosenOffer);

    const netCompleted = isNetFull(bucketContents, goalSize);
    const trialsInvested = (isFirstChoiceInBlock || switchTrial === 1) ? 1 : (priorTrialsInvested + 1);

    return {
        choice,
        chosenCreature: creature.key,
        chosenOffer,
        switchTrial,
        bucketItem: choice,
        bucketContents,
        deltaDisplay,
        netCompleted,
        trialsInvested
    };
}

/**
 * Categorizes spatial probe responses and computes goal vs. alternative mean error & RT.
 *
 * @param {Array<Object>} spatialProbes
 * @param {number} priorBucketItem - 0 if first trial in block, else 1/2/3
 * @returns {Object}
 */
export function computeSpatialSummary(spatialProbes, priorBucketItem) {
    if (!Array.isArray(spatialProbes) || spatialProbes.length === 0) {
        return {
            probes: [],
            spatial_goal_error: null,
            spatial_alt_mean_error: null,
            spatial_goal_rt: null,
            spatial_alt_mean_rt: null
        };
    }

    const categorized = spatialProbes.map(p => ({
        ...p,
        status: priorBucketItem === 0
            ? 'first_trial'
            : (p.creature_id === priorBucketItem ? 'goal' : 'alternative')
    }));

    if (priorBucketItem === 0) {
        return {
            probes: categorized,
            spatial_goal_error: null,
            spatial_alt_mean_error: null,
            spatial_goal_rt: null,
            spatial_alt_mean_rt: null
        };
    }

    const goalProbes = categorized.filter(p => p.status === 'goal');
    const altProbes = categorized.filter(p => p.status === 'alternative');

    const mean = (arr, field) => {
        const valid = arr.filter(item => item[field] !== null && item[field] !== undefined && Number.isFinite(item[field]));
        return valid.length
            ? valid.reduce((acc, item) => acc + item[field], 0) / valid.length
            : null;
    };

    return {
        probes: categorized,
        spatial_goal_error: mean(goalProbes, 'error'),
        spatial_alt_mean_error: mean(altProbes, 'error'),
        spatial_goal_rt: mean(goalProbes, 'rt'),
        spatial_alt_mean_rt: mean(altProbes, 'rt')
    };
}

/**
 * Exact dynamic-programming upper bound on the number of sequential nets achievable
 * in `nTrials` on a given schedule (for bonus normalization).
 *
 * When `allowTimeout` is true (default when response deadlines are enforced), a missed
 * decision advances the schedule while preserving the active creature and net contents.
 *
 * @param {Array<Object>} scheduleBlocks
 * @param {number} nTrials
 * @param {boolean} [allowTimeout=true]
 * @returns {number}
 */
export function computeMaxPossibleNets(scheduleBlocks, nTrials, allowTimeout = true) {
    if (!Array.isArray(scheduleBlocks) || scheduleBlocks.length === 0 || nTrials <= 0) {
        return Math.max(1, Math.round((nTrials || 100) / 6.5));
    }

    let trialsUsed = 0;
    let netsDone = 0;

    for (const block of scheduleBlocks) {
        const goal = Number(block.goal_size);
        let best = { 0: 0, 1: null, 2: null, 3: null };
        let minTrialsForBlock = null;

        for (let r = 0; r < block.trials.length; r++) {
            const row = block.trials[r];
            const offers = {
                1: Number(row.fish_val),
                2: Number(row.octopus_val),
                3: Number(row.crab_val)
            };
            const nextBest = { 0: allowTimeout ? best[0] : null, 1: null, 2: null, 3: null };
            const updateMax = (item, val) => {
                if (val !== null && (nextBest[item] === null || val > nextBest[item])) {
                    nextBest[item] = val;
                }
            };

            for (const id of [1, 2, 3]) {
                if (best[0] !== null) {
                    updateMax(id, Math.max(0, offers[id]));
                }
                for (const prior of [1, 2, 3]) {
                    if (best[prior] === null) continue;
                    if (prior === id) {
                        updateMax(id, Math.max(0, best[prior] + offers[id]));
                        if (allowTimeout) {
                            updateMax(id, best[prior]);
                        }
                    } else {
                        updateMax(id, Math.max(0, offers[id]));
                    }
                }
            }

            best = nextBest;
            if (isNetFull(Math.max(best[1] ?? -1, best[2] ?? -1, best[3] ?? -1), goal)) {
                minTrialsForBlock = r + 1;
                break;
            }
        }

        if (minTrialsForBlock === null || trialsUsed + minTrialsForBlock > nTrials) {
            break;
        }
        trialsUsed += minTrialsForBlock;
        netsDone += 1;
    }

    return Math.max(1, netsDone);
}

/**
 * Parse a resumption state string emitted by updateState().
 * Expected shapes:
 *  - `fishing_net_block_${block}_trial_${trial}_total_${total}_nets_${nets}_item_${item}_contents_${contents}_invested_${invested}`
 *  - `fishing_net_block_${block}_finish_total_${total}_nets_${nets}`
 *
 * @param {string} lastState
 * @param {string} [taskName='fishing_net']
 * @returns {Object|null}
 */
export function parseFishingNetResumption(lastState, taskName = 'fishing_net') {
    if (!lastState || typeof lastState !== 'string') return null;

    const finishRegex = new RegExp(`^${taskName}_block_(\\d+)_finish_total_(\\d+)_nets_(\\d+)$`);
    const finishMatch = lastState.match(finishRegex);
    if (finishMatch) {
        return {
            completedBlock: parseInt(finishMatch[1], 10),
            trialInBlock: 0,
            totalTrials: parseInt(finishMatch[2], 10),
            blocksCompleted: parseInt(finishMatch[3], 10),
            bucketItem: 0,
            bucketContents: 0,
            trialsInvested: 0,
            blockFinished: true
        };
    }

    const trialRegex = new RegExp(
        `^${taskName}_block_(\\d+)_trial_(\\d+)_total_(\\d+)_nets_(\\d+)(?:_item_(\\d+)_contents_([\\d.eE+-]+)_invested_(\\d+))?$`
    );
    const trialMatch = lastState.match(trialRegex);
    if (trialMatch) {
        return {
            completedBlock: parseInt(trialMatch[1], 10) - 1,
            currentBlock: parseInt(trialMatch[1], 10),
            trialInBlock: parseInt(trialMatch[2], 10),
            totalTrials: parseInt(trialMatch[3], 10),
            blocksCompleted: parseInt(trialMatch[4], 10),
            bucketItem: trialMatch[5] !== undefined ? parseInt(trialMatch[5], 10) : 0,
            bucketContents: trialMatch[6] !== undefined ? parseFloat(trialMatch[6]) : 0,
            trialsInvested: trialMatch[7] !== undefined ? parseInt(trialMatch[7], 10) : 0,
            blockFinished: false
        };
    }

    return null;
}

/**
 * Dynamic jsPsychFishingNet parameter getters for the current block & schedule row.
 *
 * @param {Function} getBlock
 * @param {Function} getRow
 * @returns {Object}
 */
export function bindScheduleRow(getBlock, getRow) {
    return {
        block: () => getBlock().block,
        trial_in_block: () => getRow().trial,
        goal_size: () => getBlock().goal_size,
        fish_val: () => getRow().fish_val,
        octopus_val: () => getRow().octopus_val,
        crab_val: () => getRow().crab_val,
        fish_x: () => getRow().fish_x,
        fish_y: () => getRow().fish_y,
        octopus_x: () => getRow().octopus_x,
        octopus_y: () => getRow().octopus_y,
        crab_x: () => getRow().crab_x,
        crab_y: () => getRow().crab_y,
        fish_choice_height: () => getRow().fish_choice_height,
        oct_choice_height: () => getRow().oct_choice_height,
        crab_choice_height: () => getRow().crab_choice_height
    };
}

export function renderNetStackHTML(creatureKey) {
    if (!creatureKey || !CREATURE_SVGS[creatureKey]) {
        return `<span class="fn-net-stack-layer">${CREATURE_SVGS.net}</span>`;
    }
    return `
        <span class="fn-net-stack-layer">${CREATURE_SVGS.net_back}</span>
        <span class="fn-net-stack-creature">${CREATURE_SVGS[creatureKey]}</span>
        <span class="fn-net-stack-layer fn-net-stack-front">${CREATURE_SVGS.net_overlay}</span>
    `;
}

/**
 * Convert PsychoPy norm coordinates [-1, 1] (+y up) to CSS percentage coordinates.
 *
 * @param {number} x
 * @param {number} y
 * @returns {{leftPct: number, topPct: number}}
 */
export function normToArenaPct(x, y) {
    return {
        leftPct: (x + 1) * 50,
        topPct: (1 - y) * 50
    };
}

/**
 * Convert pointer client coordinates inside `.fn-arena` to PsychoPy norm coordinates [-1, 1] (+y up).
 *
 * @param {number} clientX
 * @param {number} clientY
 * @param {{left: number, top: number, width: number, height: number}} rect
 * @returns {{x: number, y: number}}
 */
export function arenaClientToNorm(clientX, clientY, rect) {
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    return {
        x: relX * 2 - 1,
        y: 1 - relY * 2
    };
}

const OCEAN_SCENERY_HTML = `
<div class="fn-ocean-scenery" aria-hidden="true">
    <svg class="fn-ocean-waves" viewBox="0 0 1440 900" preserveAspectRatio="none" focusable="false">
        <defs>
            <linearGradient id="fn-sunbeam-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.46"/>
                <stop offset="42%" stop-color="#ffffff" stop-opacity="0.16"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
            </linearGradient>
        </defs>
        <path d="M0,0 L1440,0 L1440,34 C1220,50 980,18 720,34 C460,50 220,20 0,36 Z" fill="#f6fbff" opacity="0.92"/>
        <path d="M0,36 C220,20 460,50 720,34 C980,18 1220,50 1440,34 L1440,56 C1180,40 920,68 660,52 C400,36 180,62 0,50 Z" fill="#ffffff" opacity="0.36"/>
        <polygon points="150,30 310,36 510,480 290,480" fill="url(#fn-sunbeam-grad)"/>
        <polygon points="510,34 730,28 970,520 690,520" fill="url(#fn-sunbeam-grad)"/>
        <polygon points="940,28 1080,38 1290,450 1110,450" fill="url(#fn-sunbeam-grad)"/>
        <path d="M0,36 C220,20 460,50 720,34 C980,18 1220,50 1440,34" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="2.5"/>
        <path d="M0,826 C300,792 620,844 960,810 C1190,788 1340,814 1440,804 L1440,900 L0,900 Z" fill="#c5dcef" opacity="0.72"/>
        <path d="M0,854 C260,874 580,832 920,860 C1180,880 1330,848 1440,856 L1440,900 L0,900 Z" fill="#b6cfe8" opacity="0.78"/>
        <path d="M0,854 C260,874 580,832 920,860 C1180,880 1330,848 1440,856" fill="none" stroke="#ffffff" stroke-opacity="0.38" stroke-width="1.6"/>
    </svg>
    <svg class="fn-ocean-kelp fn-ocean-kelp-left" viewBox="0 0 160 200" preserveAspectRatio="xMinYMax meet" focusable="false">
        <path d="M6,202 C4,174 20,150 14,122 C12,113 17,109 20,112 C24,116 22,128 24,142 C28,166 16,182 18,202 Z" fill="#a3c1de" opacity="0.7"/>
        <path d="M20,202 C12,156 44,114 28,62 C23,44 30,30 35,30 C41,30 39,48 43,68 C54,118 28,158 36,202 Z" fill="#aecae4" opacity="0.78"/>
        <path d="M48,202 C44,166 72,134 60,90 C56,76 62,66 66,67 C71,68 69,82 72,96 C82,138 58,168 63,202 Z" fill="#bad3ea" opacity="0.72"/>
        <path d="M62,202 C62,188 76,183 88,185 C100,187 108,193 108,202 Z" fill="#a9c6e1" opacity="0.65"/>
    </svg>
    <svg class="fn-ocean-kelp fn-ocean-kelp-right" viewBox="0 0 160 200" preserveAspectRatio="xMaxYMax meet" focusable="false">
        <path d="M142,202 C146,172 130,146 138,116 C140,107 145,103 148,106 C151,110 149,124 147,138 C143,164 154,182 152,202 Z" fill="#a3c1de" opacity="0.72"/>
        <path d="M126,202 C136,154 104,110 122,56 C127,38 121,23 116,24 C110,25 112,42 107,64 C95,114 122,156 112,202 Z" fill="#aecae4" opacity="0.78"/>
        <path d="M98,202 C104,168 78,138 90,96 C94,82 89,72 84,74 C79,76 81,90 78,104 C69,142 90,170 85,202 Z" fill="#bad3ea" opacity="0.72"/>
        <path d="M46,202 C46,191 56,185 70,186 C83,187 92,193 92,202 Z" fill="#a9c6e1" opacity="0.65"/>
    </svg>
</div>
`;

const MURK_SILT_MOTES = [
    [130, 175, 2.0, 0.30, '#f0f8ff'], [265, 315, 2.6, 0.36, '#ffffff'], [350, 145, 1.8, 0.30, '#f0f8ff'],
    [475, 240, 3.1, 0.40, '#ffffff'], [545, 445, 2.2, 0.32, '#f0f8ff'], [685, 165, 2.5, 0.34, '#ffffff'],
    [775, 310, 1.9, 0.30, '#f0f8ff'], [910, 210, 2.9, 0.42, '#ffffff'], [1065, 135, 2.1, 0.33, '#f0f8ff'],
    [1195, 295, 2.7, 0.36, '#ffffff'], [1310, 425, 2.1, 0.31, '#f0f8ff'], [185, 565, 3.2, 0.43, '#ffffff'],
    [295, 685, 2.4, 0.35, '#f0f8ff'], [445, 595, 3.3, 0.46, '#ffffff'], [615, 715, 2.6, 0.38, '#f0f8ff'],
    [740, 625, 2.0, 0.32, '#ffffff'], [875, 735, 3.1, 0.44, '#f0f8ff'], [1015, 565, 2.6, 0.35, '#ffffff'],
    [1160, 690, 2.3, 0.38, '#f0f8ff'], [1295, 610, 2.8, 0.36, '#ffffff'], [515, 795, 3.0, 0.41, '#f0f8ff'],
    [1005, 815, 2.5, 0.36, '#ffffff'], [335, 430, 1.7, 0.30, '#f0f8ff'], [650, 355, 2.1, 0.34, '#ffffff'],
    [840, 485, 1.6, 0.30, '#f0f8ff'], [1110, 395, 2.3, 0.35, '#ffffff']
];

// [cx, cy, r, alpha] grouped into 6 meandering rising plumes across the viewport
const MURK_BUBBLES = [
    // Plume 1 (~x 165, foreground-left)
    [172, 235, 16, 0.60], [156, 272, 11, 0.52], [174, 316, 8.5, 0.42], [160, 362, 7.0, 0.38],
    [148, 412, 5.5, 0.34], [164, 466, 9.5, 0.48], [176, 514, 4.5, 0.33], [158, 565, 3.8, 0.32],
    // Plume 2 (~x 380, mid-depth left)
    [392, 165, 14, 0.54], [374, 204, 10, 0.44], [386, 248, 7.5, 0.40], [398, 294, 5.0, 0.34],
    [378, 344, 12, 0.52], [364, 386, 6.5, 0.38], [382, 434, 4.8, 0.33], [372, 492, 3.6, 0.32],
    // Plume 3 (~x 575, background center-left)
    [568, 365, 13, 0.42], [584, 405, 9.0, 0.38], [566, 452, 6.5, 0.34], [578, 502, 11, 0.41],
    [592, 548, 7.0, 0.35], [574, 598, 5.0, 0.33], [562, 650, 8.0, 0.38], [580, 700, 4.2, 0.32],
    // Plume 4 (~x 805, foreground center-right)
    [814, 210, 18.5, 0.64], [794, 254, 12.5, 0.56], [810, 304, 9.5, 0.44], [824, 352, 6.5, 0.38],
    [802, 404, 14, 0.58], [788, 448, 8.0, 0.42], [806, 502, 5.5, 0.35], [796, 558, 4.0, 0.32],
    // Plume 5 (~x 1040, background right)
    [1032, 195, 15, 0.44], [1048, 240, 10.5, 0.39], [1034, 290, 7.5, 0.35], [1020, 340, 5.2, 0.32],
    [1042, 392, 11.5, 0.42], [1054, 438, 6.8, 0.34], [1036, 488, 4.8, 0.32], [1046, 542, 3.6, 0.32],
    // Plume 6 (~x 1250, foreground far-right)
    [1246, 330, 17, 0.62], [1262, 374, 12, 0.54], [1242, 422, 8.5, 0.42], [1254, 472, 6.0, 0.36],
    [1268, 524, 13, 0.56], [1248, 570, 7.8, 0.40], [1238, 622, 5.0, 0.33], [1256, 676, 3.9, 0.32]
];

const RECALL_MASK_BUBBLES_SVG = MURK_BUBBLES.map(([cx, cy, r, alpha]) => {
    const hx = (cx - 0.33 * r).toFixed(1);
    const hy = (cy - 0.33 * r).toFixed(1);
    const rx = (0.22 * r).toFixed(1);
    const ry = (0.10 * r).toFixed(1);
    const glint = r >= 9
        ? `<circle cx="${(cx + 0.35 * r).toFixed(1)}" cy="${(cy + 0.35 * r).toFixed(1)}" r="${(0.075 * r).toFixed(1)}" fill="rgba(255,255,255,${(0.46 * alpha).toFixed(2)})"/>`
        : '';
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#fn-murk-bubble)" opacity="${alpha}" stroke="rgba(255,255,255,${(0.66 * alpha).toFixed(2)})" stroke-width="${r >= 13 ? 1.15 : 0.85}"/><ellipse cx="${hx}" cy="${hy}" rx="${rx}" ry="${ry}" transform="rotate(-36 ${hx} ${hy})" fill="rgba(255,255,255,${(0.76 * alpha).toFixed(2)})"/>${glint}`;
}).join('');

const RECALL_MASK_MOTES_SVG = MURK_SILT_MOTES
    .map(([cx, cy, r, op, col]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}" opacity="${op}"/>`)
    .join('');

const RECALL_MASK_HTML = `
<div class="fn-recall-mask" aria-hidden="true">
    <svg class="fn-recall-mask-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
            <radialGradient id="fn-murk-bubble" cx="36%" cy="34%" r="65%">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.04"/>
                <stop offset="56%" stop-color="#e4f2fc" stop-opacity="0.15"/>
                <stop offset="84%" stop-color="#ffffff" stop-opacity="0.38"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0.64"/>
            </radialGradient>
        </defs>
        ${RECALL_MASK_MOTES_SVG}
        ${RECALL_MASK_BUBBLES_SVG}
    </svg>
</div>
`;

/**
 * Render the Fishing Net stage HTML for live trials, block boundaries, and instruction/quiz previews.
 *
 * @param {Object} viewState
 * @returns {string}
 */
export function renderFishingStageHTML(viewState) {
    const {
        phase = 'trial',            // 'spatial_only' | 'start_block' | 'trial' | 'finish_block'
        subphase = 'decision',      // 'go' | 'flash' | 'recall' | 'decision' | 'update_1' | 'update_2' | 'click_again'
        stimulusSet = 'set_1',
        isPractice = false,
        isPreview = false,
        blocksCompleted = 0,
        totalTrialsCompleted = 0,
        maxTrials = 100,
        goalSize = 36,
        bucketItem = 0,
        bucketContents = 0,
        priorBucketContents = 0,
        deltaDisplay = 0,
        switchTrial = 0,
        chosenCreatureId = null,
        selectedChoiceId = null,
        caughtPosition = null,      // { x, y } in [-1, +1] norm coordinates
        options = [],
        spatialPositions = null,    // { 1: {x, y}, 2: {x, y}, 3: {x, y} }
        showFlashCreatures = false,
        probeCreatureId = null,
        probeStep = 1,
        probeTotal = 3,
        touchMode = false,
        buttonLabel = null,
        bannerText = null,
        hideNetBar = false,
        compactPreview = false
    } = viewState;

    const creatures = getCreatures(stimulusSet);
    const catchesRemaining = Math.max(0, maxTrials - totalTrialsCompleted);
    const showNetBar = !hideNetBar && (
        phase === 'start_block' ||
        phase === 'finish_block' ||
        (phase === 'trial' && ['decision', 'update_1', 'update_2', 'click_again'].includes(subphase))
    );

    const liveAttr = (!isPreview && !isPractice && phase === 'trial') ? ' data-live-trial="true"' : '';
    const previewClass = isPreview ? ' fn-stage-preview' : '';
    const compactClass = compactPreview ? ' fn-stage-compact' : '';

    // Exact 1:1 scale across full stage width (84 units = 100cqw, matching PsychoJS spatial_weight = 42)
    const targetCqw = (Math.min(SCALE_MAX_UNITS, Math.max(0, goalSize)) / SCALE_MAX_UNITS) * 100;

    // Determine net bar icon and fill segments
    const activeNetCreatureId = (subphase === 'update_1' || subphase === 'update_2')
        ? (chosenCreatureId || bucketItem)
        : bucketItem;
    const netCreatureKey = activeNetCreatureId && creatures[activeNetCreatureId]
        ? creatures[activeNetCreatureId].key
        : null;

    let netFillHTML = '';
    if (phase === 'finish_block') {
        netFillHTML = `<div class="fn-net-fill fn-net-fill-complete" style="width: 100%;" data-units="${goalSize}"></div>`;
    } else if (subphase === 'update_1') {
        if (switchTrial === 1) {
            // Switch forfeits previous net; briefly shows empty net before filling with new creature
            netFillHTML = `<div class="fn-net-fill fn-net-fill-empty" style="width: 0%;"></div>`;
        } else if (deltaDisplay >= 0) {
            const baseUnits = Math.min(goalSize, Math.max(0, priorBucketContents));
            const gainUnits = Math.min(Math.max(0, goalSize - baseUnits), deltaDisplay);
            const basePct = goalSize > 0 ? (baseUnits / goalSize) * 100 : 0;
            const gainPct = goalSize > 0 ? (gainUnits / goalSize) * 100 : 0;
            netFillHTML = `
                <div class="fn-net-fill fn-net-fill-amber" style="width: ${basePct}%;"></div>
                <div class="fn-net-delta fn-net-delta-gain" style="left: ${basePct}%; width: ${gainPct}%;"></div>
            `;
        } else {
            const lossUnits = Math.min(priorBucketContents, Math.abs(deltaDisplay));
            const keptUnits = Math.min(goalSize, Math.max(0, priorBucketContents - lossUnits));
            const clampedLoss = Math.min(Math.max(0, goalSize - keptUnits), lossUnits);
            const keptPct = goalSize > 0 ? (keptUnits / goalSize) * 100 : 0;
            const lossPct = goalSize > 0 ? (clampedLoss / goalSize) * 100 : 0;
            netFillHTML = `
                <div class="fn-net-fill fn-net-fill-amber" style="width: ${keptPct}%;"></div>
                <div class="fn-net-delta fn-net-delta-loss" style="left: ${keptPct}%; width: ${lossPct}%;"></div>
            `;
        }
    } else {
        const filledUnits = Math.min(goalSize, Math.max(0, bucketContents));
        const fillPct = goalSize > 0 ? (filledUnits / goalSize) * 100 : 0;
        netFillHTML = `<div class="fn-net-fill fn-net-fill-amber" style="width: ${fillPct}%;" data-units="${filledUnits}"></div>`;
    }

    // Build inner arena contents depending on phase & subphase
    let arenaContent = '';

    if (phase === 'start_block') {
        const btnText = buttonLabel || 'Start fishing';
        arenaContent = `
            <div class="fn-center-prompt">
                <p class="fn-prompt-title">${isPractice ? 'Practice fishing spot' : 'New fishing spot'}</p>
                <p class="fn-prompt-sub">${isPractice ? 'The bar below shows the size of your net. Practice won’t count towards your bonus.' : 'The target size of your new net is shown below.'}</p>
                ${isPreview ? '' : `<button type="button" class="fn-btn fn-btn-primary" id="fn-start-block-btn">${btnText}</button>`}
            </div>
        `;
    } else if (phase === 'finish_block') {
        const btnText = buttonLabel || 'Next fishing spot';
        arenaContent = `
            <div class="fn-center-prompt fn-celebrate">
                <div class="fn-reward-pill">
                    <span class="fn-reward-plus">+1</span>
                    <span class="fn-reward-bag">${CREATURE_SVGS.money_bag}</span>
                </div>
                <p class="fn-prompt-title">${isPreview ? 'One full net' : 'Well done, you filled a net!'}</p>
                ${isPreview || isPractice || catchesRemaining === 0 ? '' : '<p class="fn-prompt-sub">Moving to a new fishing spot with a fresh net.</p>'}
                ${isPreview ? '' : `<button type="button" class="fn-btn fn-btn-primary" id="fn-finish-block-btn">${btnText}</button>`}
            </div>
        `;
    } else if (subphase === 'go') {
        arenaContent = `
            <div class="fn-center-prompt">
                <p class="fn-prompt-title">Ready to find the creatures?</p>
                ${isPreview ? '<div class="fn-btn fn-btn-primary fn-btn-static">Go</div>' : '<button type="button" class="fn-btn fn-btn-primary" id="fn-go-btn">Go</button>'}
            </div>
        `;
    } else if (subphase === 'flash' && spatialPositions) {
        const creaturesHTML = showFlashCreatures
            ? [1, 2, 3].map(id => {
                const pos = normToArenaPct(spatialPositions[id].x, spatialPositions[id].y);
                return `<div class="fn-flash-creature" data-creature-id="${id}" style="left: ${pos.leftPct}%; top: ${pos.topPct}%;">${CREATURE_SVGS[creatures[id].key]}</div>`;
            }).join('')
            : '';
        arenaContent = `<div class="fn-flash-layer">${creaturesHTML}</div>`;
    } else if (subphase === 'recall' && probeCreatureId) {
        const probeCreature = creatures[probeCreatureId];
        const spot = isPreview && spatialPositions?.[probeCreatureId];
        const marker = spot && normToArenaPct(spot.x, spot.y);
        arenaContent = `
            <div class="fn-recall-layer" id="fn-recall-arena">
                <div class="fn-probe-badge">
                    <span class="fn-probe-circle">
                        <span class="fn-probe-icon">${CREATURE_SVGS[probeCreature.key]}</span>
                    </span>
                    <span class="fn-probe-step">${probeStep}/${probeTotal}</span>
                </div>
                <div class="fn-recall-hint">${touchMode ? 'Tap' : 'Click'} where you saw the ${probeCreature.label.toLowerCase()}</div>
                <div class="fn-click-marker" id="fn-click-marker" ${marker ? `style="left: ${marker.leftPct}%; top: ${marker.topPct}%"` : 'hidden'}></div>
            </div>
        `;
    } else if (subphase === 'decision') {
        const rowsHTML = options.map(opt => {
            const isNeg = opt.val < 0;
            const barUnits = Math.min(SCALE_MAX_UNITS, Math.abs(opt.val));
            const barCqw = (barUnits / SCALE_MAX_UNITS) * 100;
            const isSelected = selectedChoiceId === opt.id;
            return `
                <button type="button"
                        class="fn-option-row${isSelected ? ' fn-option-selected' : ''}"
                        data-creature-id="${opt.id}"
                        data-creature="${opt.key}"
                        data-slot="${opt.slot}"
                        aria-label="Choose ${opt.label}">
                    <span class="fn-option-icon">${CREATURE_SVGS[opt.key]}</span>
                    <span class="fn-offer-bar ${isNeg ? 'fn-offer-neg' : 'fn-offer-pos'}"
                          data-units="${Math.abs(opt.val)}"
                          data-signed-units="${opt.val}"
                          style="width: ${barCqw}cqw;"></span>
                </button>
            `;
        }).join('');

        const banner = bannerText ? `<div class="fn-decision-banner">${bannerText}</div>` : '';
        arenaContent = `${banner}<div class="fn-options-list">${rowsHTML}</div>`;
    } else if (subphase === 'update_1' || subphase === 'update_2') {
        const caughtId = chosenCreatureId || bucketItem;
        const caughtCreature = creatures[caughtId];
        const cPos = caughtPosition ? normToArenaPct(caughtPosition.x, caughtPosition.y) : { leftPct: 50, topPct: 50 };
        arenaContent = `
            <div class="fn-update-layer">
                <div class="fn-caught-badge" style="left: ${cPos.leftPct}%; top: ${cPos.topPct}%;">
                    ${renderNetStackHTML(caughtCreature?.key)}
                </div>
            </div>
        `;
    } else if (subphase === 'click_again') {
        let feedback = '';
        if (isPractice) {
            if (switchTrial) {
                feedback = bucketContents > 0
                    ? `You switched. Only the new ${creatures[bucketItem].plural} are in your net.`
                    : 'You switched to a red bar. Your net is empty.';
            } else if (deltaDisplay < 0) {
                feedback = 'The red bar took some of your catch away.';
            } else if (totalTrialsCompleted === 1) {
                feedback = 'The blue bar shows how much you caught.';
            }
        }
        arenaContent = `
            <div class="fn-click-again-layer" id="fn-click-again-arena">
                <div class="fn-center-prompt fn-click-again-prompt">
                    ${feedback ? `<p class="fn-prompt-sub">${feedback}</p>` : ''}
                    <p class="fn-prompt-title">${touchMode ? 'Tap' : 'Click'} to fish again</p>
                </div>
            </div>
        `;
    }

    const hudHTML = `
        <div class="fn-hud">
            <div class="fn-hud-pill" title="Nets completed">
                <span class="fn-hud-bag">${CREATURE_SVGS.money_bag}</span>
                <span class="fn-hud-val" id="fn-hud-nets">${blocksCompleted}</span>
            </div>
            <div class="fn-hud-pill fn-hud-trials" title="Catches remaining">
                <span class="fn-hud-val" id="fn-hud-remaining">${catchesRemaining}/${maxTrials}</span>
            </div>
        </div>
    `;

    // Always render identical .fn-net-row DOM (toggling visibility only) so .fn-porthole never shifts
    const netHiddenClass = showNetBar ? '' : ' fn-net-row-hidden';
    const netHiddenAria = showNetBar ? '' : ' aria-hidden="true"';
    const netHTML = `
        <div class="fn-net-row${netHiddenClass}"${netHiddenAria}>
            <div class="fn-net-icon-wrap" aria-label="Current creature in net">
                ${renderNetStackHTML(netCreatureKey)}
            </div>
            <div class="fn-net-track">
                <div class="fn-net-target${phase === 'finish_block' ? ' fn-net-target-complete' : ''}"
                     data-units="${goalSize}"
                     style="width: ${targetCqw}cqw;">
                    ${netFillHTML}
                </div>
            </div>
        </div>
    `;

    return `
        <div class="fn-stage${previewClass}${compactClass}"${liveAttr} data-phase="${phase}" data-subphase="${subphase}">
            <div class="fn-porthole">
                <div class="fn-sub-window" aria-hidden="true">
                    ${OCEAN_SCENERY_HTML}
                    ${RECALL_MASK_HTML}
                </div>
                ${hudHTML}
                <div class="fn-arena">
                    ${arenaContent}
                </div>
            </div>
            ${netHTML}
        </div>
    `;
}

// Register globally so classic <script> plugins (plugin-fishing-net.js) can share the exact same logic
globalThis.FishingNetCore = {
    SCALE_MAX_UNITS,
    FISHING_NET_DEFAULTS,
    ALL_FISHING_NET_SCHEDULES,
    STIMULUS_SETS,
    CREATURES,
    CREATURE_BY_KEY,
    CREATURE_SVGS,
    getCreatures,
    resolveFishingNetSchedule,
    resolveFishingNetStimulusSet,
    bindScheduleRow,
    shouldRunSpatialTask,
    getOrderedOptions,
    stepFishingNetChoice,
    computeSpatialSummary,
    computeMaxPossibleNets,
    parseFishingNetResumption,
    normToArenaPct,
    arenaClientToNorm,
    renderFishingStageHTML
};
