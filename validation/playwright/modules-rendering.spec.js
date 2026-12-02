import { expect, test } from '@playwright/test';

// Modules run several tasks in one sitting through experiment.html?module=<name>. These pin
// the CoMPACT modules: which task a saved state resumes at, that the website's session label
// reaches every task, and that each module loads.

const only = (testInfo) =>
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for module wiring');

const launch = (module, session, extra = '') =>
  `/experiment.html?participant_id=module-check&context=relmed&module=${module}&session=${encodeURIComponent(session)}${extra}`;

test('a saved state resumes the module at the task it belongs to', async ({ page }, testInfo) => {
  only(testInfo);
  await page.goto(launch('gng', 'Session 1'));
  const found = await page.evaluate(async () => {
    const { moduleResumeIndex } = await import('/api/utils.js');
    const { ModuleRegistry } = await import('/api/module-registry.js');
    const at = (module, state) => {
      const m = ModuleRegistry[module];
      const i = moduleResumeIndex(m, state);
      return i < 0 ? null : m.elements[i].name;
    };
    return {
      fresh: at('pilt_to_test', 'none'),
      unknown: at('pilt_to_test', 'something_else'),
      keyPress: at('pilt_to_test', 'max_press_rate_end'),
      lottery: at('pilt_to_test', 'pavlovian_lottery_4'),
      lotteryStart: at('pilt_to_test', 'prepilt_conditioning_start'),
      pilt: at('pilt_to_test', 'pilt_block_3_start'),
      vigour: at('pilt_to_test', 'vigour_task_start'),
      pit: at('pilt_to_test', 'pit_task_start'),
      vigourTest: at('pilt_to_test', 'vigour_test_task_start'),
      piltTest: at('pilt_to_test', 'pilt_test_task_start'),
      gng: at('gng', 'robot_gng_block_1_trial_40'),
    };
  });
  expect(found).toEqual({
    fresh: null,
    unknown: null,
    keyPress: 'max_press_test',
    lottery: 'pavlovian_lottery',
    lotteryStart: 'pavlovian_lottery',
    pilt: 'PILT',
    vigour: 'vigour',
    pit: 'PIT',
    vigourTest: 'vigour_test',
    piltTest: 'post_PILT_test',
    gng: 'robot_gng',
  });
});

test('resuming skips the finished tasks and welcomes the participant back', async ({ page }, testInfo) => {
  only(testInfo);
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  await page.goto(launch('pilt_to_test', 'Session 1', '&module_state=vigour_task_start'));
  await expect(page.locator('#jspsych-content')).toBeAttached({ timeout: 15000 });
  await expect.poll(() => logs.some((l) => l.includes('Resuming module pilt_to_test at vigour'))).toBe(true);
  await expect(page.getByText('Welcome back!')).toBeVisible({ timeout: 15000 });
});

test('the session label reaches every task in a module', async ({ page }, testInfo) => {
  only(testInfo);
  const logs = [];
  const errors = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(launch('gng', 'Session 2'));
  await expect(page.locator('#jspsych-content')).toBeAttached({ timeout: 15000 });
  await expect.poll(() => logs.some((l) => l.includes('Loading sequence for task robot_gng: wk2'))).toBe(true);
  expect(errors).toEqual([]);
});

test('a module refuses a session that one of its tasks lacks', async ({ page }, testInfo) => {
  only(testInfo);
  // PILT has a practice variant but the PILT test does not, so pilt_to_test cannot run it
  await page.goto(launch('pilt_to_test', 'practice'));
  await expect(page.getByText('Error Loading Experiment')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/post_PILT_test has no "practice" variant/)).toBeVisible();
});

test('a module refuses a session none of its tasks knows', async ({ page }, testInfo) => {
  only(testInfo);
  await page.goto(launch('gng', 'Session 9'));
  await expect(page.getByText('Error Loading Experiment')).toBeVisible({ timeout: 15000 });
});

for (const [module, session] of [['practice', 'practice'], ['pilt_to_test', 'Session 1'], ['gng', 'Session 1']]) {
  test(`module ${module} loads`, async ({ page }, testInfo) => {
    only(testInfo);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(launch(module, session));
    await expect(page.locator('#jspsych-content')).toBeAttached({ timeout: 15000 });
    await expect(page.getByText('Error Loading Experiment')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

// Runs a module to the end in simulation (auto-play) and reports what it did: the bonus the
// bonus screen showed, the trial phases that ran, and how often it ended the task. Ending is
// counted from endExperiment's log line: on 127.0.0.1 saveDataREDCap skips posting to the
// parent (development mode), so the endTask message itself is not observable here.
const simulateModule = async (page, module, { state = '', sessionState = null } = {}) => {
  const logs = [];
  const errors = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const extra = '&simulate=1' +
    (state ? `&module_state=${encodeURIComponent(state)}` : '') +
    (sessionState ? `&session_state=${encodeURIComponent(JSON.stringify(sessionState))}` : '');
  await page.goto(launch(module, 'Session 1', extra));
  await expect(page.getByText('Thank you for participating!')).toBeVisible({ timeout: 240000 });
  const run = await page.evaluate(() => {
    const data = jsPsych.data.get().values();
    return {
      bonus: data.find((d) => d.trialphase === 'bonus_trial')?.bonus,
      phases: data.map((d) => d.trialphase).filter(Boolean),
    };
  });
  return {
    ...run,
    endCalls: logs.filter((l) => l.includes('Experiment finished. Sending final data')).length,
    errors,
  };
};

test('a resumed Robot Factory keeps the bonus banked before the interruption, once', async ({ page }, testInfo) => {
  only(testInfo);
  // Robot Factory is not repeated on resume, so this sitting adds nothing to the banked
  // £0.90 of £-0.50..£1.50: (0.90 + 0.50) / 2.00 of the module's £1.00
  const run = await simulateModule(page, 'gng', {
    state: 'robot_gng_block_1_trial_40',
    sessionState: { robot_gng: { earned: 0.9, min: -0.5, max: 1.5 } },
  });
  expect(run.errors).toEqual([]);
  expect(run.phases).not.toContain('robot_gng');
  expect(run.bonus).toBe('0.70');
  expect(run.endCalls).toBe(1);
});

test('a resumed pilt_to_test keeps every earlier task\'s banked bonus, once', async ({ page }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(300000);
  // Resumed at the PIT: PILT and vigour are done and banked; PIT banked part of its run before
  // the interruption. The PIT runs again from its first trial, so its partial banked amount is
  // replaced by this run's; PILT's and vigour's are kept, each counted once.
  const banked = {
    pilt: { earned: 30, min: 10, max: 50 },
    vigour: { earned: 2, min: 1, max: 3 },
    PIT: { earned: 0.4, min: 0.1, max: 0.6 },
  };
  const run = await simulateModule(page, 'pilt_to_test', { state: 'pit_task_start', sessionState: banked });
  expect(run.errors).toEqual([]);
  expect(run.phases).not.toContain('vigour_trial');
  expect(run.phases).toContain('pit_trial');
  const expected = await page.evaluate(async (banked) => {
    const { getTask } = await import('/api/utils.js');
    const sum = { earned: 0, min: 0, max: 0 };
    for (const [taskName, entry] of [['pilt', 'PILT'], ['vigour', 'vigour'], ['PIT', 'PIT']]) {
      const current = getTask(entry).computeBonus();
      // The restarted PIT counts this run only
      const kept = taskName === 'PIT' ? { earned: 0, min: 0, max: 0 } : banked[taskName];
      for (const k of Object.keys(sum)) sum[k] += kept[k] + current[k];
    }
    const prop = Math.max(0, Math.min(1, (sum.earned - sum.min) / (sum.max - sum.min)));
    return (prop * (5 - 3) + 3).toFixed(2);
  }, banked);
  expect(run.bonus).toBe(expected);
  expect(run.endCalls).toBe(1);
});

test('reloading at the bonus screen resumes there, with the banked bonus', async ({ page }, testInfo) => {
  only(testInfo);
  // All of pilt_to_test's tasks are banked: (33 - 11.5) / (55.5 - 11.5) of £2.00 above £3.00
  const run = await simulateModule(page, 'pilt_to_test', {
    state: 'bonus_trial',
    sessionState: {
      pilt: { earned: 30, min: 10, max: 50 },
      vigour: { earned: 2, min: 1, max: 3 },
      PIT: { earned: 1, min: 0.5, max: 2.5 },
    },
  });
  expect(run.errors).toEqual([]);
  expect(run.phases.filter((p) => p !== 'instruction')).toEqual(['bonus_trial']);
  expect(run.bonus).toBe('3.98');
  expect(run.endCalls).toBe(1);
});

test('a full gng run ends the task once, after its last screen', async ({ page }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(300000);
  const run = await simulateModule(page, 'gng');
  expect(run.errors).toEqual([]);
  expect(run.phases).toContain('robot_gng');
  expect(run.phases.indexOf('bonus_trial')).toBeGreaterThan(run.phases.lastIndexOf('robot_gng'));
  expect(run.endCalls).toBe(1);
});

test('each bonus save carries the whole sitting, so a reload at the bonus screen pays the same', async ({ page, browser }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(420000);
  // A fresh pilt_to_test: every save posts all the tasks seen so far, not just its own, and
  // the bonus screen banks every task first. Its last saved state, launched again at
  // bonus_trial with nothing left to run, must give the same bonus.
  const saves = [];
  page.on('console', (m) => {
    const t = m.text();
    if (t.startsWith('To-be-updated bonus: ')) saves.push(JSON.parse(t.slice('To-be-updated bonus: '.length)));
  });
  const first = await simulateModule(page, 'pilt_to_test');
  expect(first.errors).toEqual([]);
  const last = saves[saves.length - 1];
  expect(Object.keys(last)).toEqual(expect.arrayContaining(['pilt', 'vigour', 'PIT']));
  // A save made during the PIT already carries PILT and vigour
  const duringPit = saves.find((s) => s.PIT && !s.pilt_test);
  expect(Object.keys(duringPit)).toEqual(expect.arrayContaining(['pilt', 'vigour']));

  const reload = await browser.newPage();
  const again = await simulateModule(reload, 'pilt_to_test', { state: 'bonus_trial', sessionState: last });
  expect(again.errors).toEqual([]);
  expect(again.phases).not.toContain('pit_trial');
  expect(again.bonus).toBe(first.bonus);
  await reload.close();
});

test('a single vigour task resumed after an interruption replaces its banked partial bonus', async ({ page }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(300000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Vigour runs again from its first trial, so the banked partial attempt must not be added
  const banked = { vigour: { earned: 5, min: 1, max: 6 } };
  await page.goto('/experiment.html?participant_id=module-check&context=relmed&task=vigour&session=Session%201&simulate=1' +
    `&module_state=vigour_task_start&session_state=${encodeURIComponent(JSON.stringify(banked))}`);
  await expect(page.getByText('Thank you for participating!')).toBeVisible({ timeout: 280000 });
  const r = await page.evaluate(async () => {
    const { getTask } = await import('/api/utils.js');
    const current = getTask('vigour').computeBonus();
    const prop = Math.max(0, Math.min(1, (current.earned - current.min) / (current.max - current.min)));
    return {
      bonus: jsPsych.data.get().values().find((d) => d.trialphase === 'bonus_trial')?.bonus,
      expected: (Number.isNaN(prop) ? 0 : prop * 1.0).toFixed(2),
    };
  });
  expect(errors).toEqual([]);
  expect(r.bonus).toBe(r.expected);
});

