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
