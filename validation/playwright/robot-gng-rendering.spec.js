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

const practiceSummary = (page) =>
  page.evaluate(() => {
    const rows = jsPsych.data.get().filter({ trialphase: 'robot_gng_practice' }).values();
    const mixed = rows.filter((r) => r.practice_phase === 'mixed');
    return {
      intro: rows.filter((r) => r.practice_phase === 'intro').map((r) => r.practice),
      mixed: mixed.length,
      robotsInMixed: [...new Set(mixed.map((r) => r.practice))].sort(),
      // Each mixed trial shows its robot's number and expects its robot's action
      mismatched: mixed.filter((r) =>
        r.rune !== String(r.practice) ||
        r.correct_action !== ({ 1: 'go', 2: 'no-go', 3: 'no-go', 4: 'go' })[r.practice]
      ).length,
      capped: jsPsych.data.get().last(1).values()[0].robot_gng_practice_capped,
    };
  });

const waitForMainTask = (page) =>
  expect.poll(
    () => page.evaluate(() => jsPsych.data.get().filter({ trialphase: 'robot_gng' }).count()),
    { timeout: 280000 }
  ).toBeGreaterThan(0);

test('practice: one go per robot, then a mixed block until five in a row are correct', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for practice structure');
  test.setTimeout(300000);

  // The simulated player takes the correct action, so the mixed block ends at the streak
  await page.goto('/experiment.html?participant_id=simulate_practice_streak&context=relmed&task=robot_gng&session=Session%201');
  await waitForMainTask(page);

  const practice = await practiceSummary(page);
  expect(practice.intro).toEqual([1, 2, 3, 4]);
  expect(practice.mixed).toBe(5);
  expect(practice.mismatched).toBe(0);
  expect(practice.capped).toBe(false);
});

test('practice: a participant who never gets it right is let through at 50 practice trials', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for practice structure');
  test.setTimeout(300000);

  // Force the simulated player to press on every robot, so the no-go robots are never right
  // and the mixed block can only stop at the cap.
  await page.addInitScript(() => {
    let plugin;
    Object.defineProperty(window, 'jsPsychRobotGNG', {
      configurable: true,
      get: () => plugin,
      set: (value) => {
        const original = value.prototype.create_simulation_data;
        // Press on every robot; the trial scores the real key press against its own action
        value.prototype.create_simulation_data = function (trial, options) {
          const data = original.call(this, trial, options);
          if (data.rt === null) data.rt = 400;
          return data;
        };
        plugin = value;
      },
    });
  });
  await page.goto('/experiment.html?participant_id=simulate_practice_cap&context=relmed&task=robot_gng&session=Session%201');
  await waitForMainTask(page);

  const practice = await practiceSummary(page);
  expect(practice.intro).toEqual([1, 2, 3, 4]);
  expect(practice.intro.length + practice.mixed).toBe(50);
  expect(practice.robotsInMixed).toEqual([1, 2, 3, 4]);
  expect(practice.capped).toBe(true);
});

test('a missing runsheet fails the launch instead of finishing with no trials', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Chrome', 'one project is sufficient for the load-error path');

  // Block the sequence script, as a network failure would
  await page.route('**/tasks/robot-factory/sequences/**', (route) => route.abort());
  const posted = [];
  page.on('console', (m) => { if (m.text().includes('load_successful')) posted.push(m.text()); });
  await page.goto(launch('Session 1'));
  await expect(page.getByText('Error Loading Experiment')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/runsheets not loaded/)).toBeVisible();
  expect(posted).toEqual([]);
  await expect(page.getByText(/finished the robot factory/i)).toHaveCount(0);
});

