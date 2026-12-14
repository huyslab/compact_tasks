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

// Runs a module to the end in simulation (auto-play) and reports what it did: the trial phases
// that ran, whether any trial recorded a bonus, and how often it ended the task. Ending is
// counted from endExperiment's log line: on 127.0.0.1 saveDataREDCap skips posting to the
// parent (development mode), so the endTask message itself is not observable here.
const simulateModule = async (page, module, { state = '' } = {}) => {
  const logs = [];
  const errors = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const extra = '&simulate=1' + (state ? `&module_state=${encodeURIComponent(state)}` : '');
  await page.goto(launch(module, 'Session 1', extra));
  await expect(page.getByText('Thank you for participating!')).toBeVisible({ timeout: 240000 });
  const run = await page.evaluate(() => {
    const data = jsPsych.data.get().values();
    return {
      phases: data.map((d) => d.trialphase).filter(Boolean),
      recordsBonus: data.some((d) => 'bonus' in d),
    };
  });
  return {
    ...run,
    endCalls: logs.filter((l) => l.includes('Experiment finished. Sending final data')).length,
    errors,
  };
};

test('a resumed Robot Factory is not repeated, and the module still ends once', async ({ page }, testInfo) => {
  only(testInfo);
  const run = await simulateModule(page, 'gng', { state: 'robot_gng_block_1_trial_40' });
  expect(run.errors).toEqual([]);
  expect(run.phases).not.toContain('robot_gng');
  expect(run.endCalls).toBe(1);
});

test('a resumed pilt_to_test skips the finished tasks and ends once', async ({ page }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(300000);
  // Resumed at the PIT: PILT and vigour are done; the PIT runs again from its first trial
  const run = await simulateModule(page, 'pilt_to_test', { state: 'pit_task_start' });
  expect(run.errors).toEqual([]);
  expect(run.phases).not.toContain('vigour_trial');
  expect(run.phases).toContain('pit_trial');
  expect(run.phases).not.toContain('bonus_trial');
  expect(run.recordsBonus).toBe(false);
  expect(run.endCalls).toBe(1);
});

test('a sitting saved at the old bonus screen resumes at the end message', async ({ page }, testInfo) => {
  only(testInfo);
  // Modules used to end with a bonus screen; a state saved there means every task was done
  const run = await simulateModule(page, 'pilt_to_test', { state: 'bonus_trial' });
  expect(run.errors).toEqual([]);
  expect(run.phases.filter((p) => p !== 'instruction')).toEqual([]);
  expect(run.endCalls).toBe(1);
});

test('a full gng run shows no bonus and ends the task once, after its last screen', async ({ page }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(300000);
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  const run = await simulateModule(page, 'gng');
  expect(run.errors).toEqual([]);
  expect(run.phases).toContain('robot_gng');
  expect(run.phases).not.toContain('bonus_trial');
  expect(run.recordsBonus).toBe(false);
  // No bonus state is sent to the website any more
  expect(logs.some((l) => l.startsWith('To-be-updated bonus'))).toBe(false);
  expect(run.endCalls).toBe(1);
});

test('a single task ends with its own end screen and ends the task once', async ({ page }, testInfo) => {
  only(testInfo);
  testInfo.setTimeout(300000);
  const logs = [];
  const errors = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/experiment.html?participant_id=module-check&context=relmed&task=vigour&session=Session%201&simulate=1');
  await expect(page.getByText('Thank you for participating!')).toBeVisible({ timeout: 280000 });
  const r = await page.evaluate(() => {
    const data = jsPsych.data.get().values();
    return {
      phases: data.map((d) => d.trialphase).filter(Boolean),
      recordsBonus: data.some((d) => 'bonus' in d),
    };
  });
  expect(errors).toEqual([]);
  expect(r.phases[r.phases.length - 1]).toBe('task_end');
  expect(r.phases).not.toContain('bonus_trial');
  expect(r.recordsBonus).toBe(false);
  expect(logs.filter((l) => l.includes('Experiment finished. Sending final data')).length).toBe(1);
});
