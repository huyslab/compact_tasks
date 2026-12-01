import { expect, test } from '@playwright/test';
import { defineTaskRenderingTest } from './support/render-check.js';
import { TASKS } from './support/task-config.js';

defineTaskRenderingTest('robot_gng', TASKS.robot_gng);

// The website launches tasks through experiment.html with a session label; these pin how
// Robot Factory takes it there (the example page never exercises this path).
const launch = (session) =>
  `/experiment.html?participant_id=session-mapping-check&context=relmed&task=robot_gng&session=${encodeURIComponent(session)}`;

test('website Session 2 runs Robot Factory with the wk2 runes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for session mapping');

  const errors = [];
  const logs = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => logs.push(m.text()));
  await page.goto(launch('Session 2'));
  await expect(page.locator('#jspsych-content')).toBeAttached({ timeout: 15000 });
  await expect(page.getByText('Error Loading Experiment')).toHaveCount(0);

  // The label resolves to the wk2 variant (BACS2 runes), not the registry's wk0 default
  await expect.poll(() => logs.some((l) => l.includes('Loading sequence for task robot_gng: wk2'))).toBe(true);
  const settings = await page.evaluate(async () => {
    const { SESSION_RUNE_SETS } = await import('/tasks/robot-factory/utils.js');
    return SESSION_RUNE_SETS.wk2;
  });
  expect(settings).toBe('bacs2');
  expect(errors).toEqual([]);
});

test('an unknown session is refused rather than given another session\'s runes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for session mapping');

  await page.goto(launch('Session 9'));
  await expect(page.getByText('Error Loading Experiment')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/robot_gng task needs it to pick its session variant/)).toBeVisible();
});

test('the same participant and session always get the same runes and robot order', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for seeding');

  await page.goto(launch('Session 1'));
  await expect(page.locator('#jspsych-content')).toBeAttached({ timeout: 15000 });

  const build = () =>
    page.evaluate(async () => {
      const { seedRobotGNGRandom, drawRuneAssignment, buildRobotGNGBlocks } =
        await import('/tasks/robot-factory/utils.js');
      const settings = { session: 'wk0', n_blocks: 1, task_name: 'robot_gng' };
      seedRobotGNGRandom('participant-42|wk0|robot_gng');
      const aesthetics = drawRuneAssignment(settings);
      const blocks = buildRobotGNGBlocks(settings, aesthetics);
      return blocks[0].map((t) => `${t.robot}:${t.robot_rune}`).join(',');
    });

  const first = await build();
  const second = await build();
  expect(first.split(',')).toHaveLength(120);
  expect(first).not.toMatch(/undefined/);
  expect(second).toBe(first);
});

test('a participant interrupted part way through does not repeat the task', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for resumption');

  await page.goto(launch('Session 1'));
  await expect(page.locator('#jspsych-content')).toBeAttached({ timeout: 15000 });
  const lengths = await page.evaluate(async () => {
    const { createTaskTimeline } = await import('/api/index.js');
    window.last_state = 'none';
    const fresh = (await createTaskTimeline('robot_gng', { session: 'wk0', sequence: 'wk0' })).length;
    window.last_state = 'robot_gng_block_1_trial_37';
    const resumed = (await createTaskTimeline('robot_gng', { session: 'wk0', sequence: 'wk0' })).length;
    return { fresh, resumed };
  });
  expect(lengths.fresh).toBeGreaterThan(0);
  expect(lengths.resumed).toBe(0);
});
