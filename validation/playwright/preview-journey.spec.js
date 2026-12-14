import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, trackPageErrors } from './support/helpers.js';

const linkParams = async page => new URL(await page.locator('#url').inputValue()).searchParams;

test('the selector lists the registries and only offers compatible previews', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/');
  const { modules, tasks } = await page.evaluate(async () => {
    const { listModules, listTasks } = await import('/api/index.js');
    return { modules: listModules(), tasks: listTasks() };
  });
  const keys = name => page.locator(`input[name="${name}"]`).evaluateAll(inputs => inputs.map(i => i.value));
  expect(await keys('module')).toEqual(modules);
  expect(await keys('task')).toEqual(tasks);
  await expectNoHorizontalOverflow(page);

  await page.locator('#session').selectOption('practice');
  await expect(page.locator('input[value="pilt_to_test"]')).toBeDisabled();
  await expect(page.locator('input[value="practice"]')).toBeChecked();
  await expect(page.locator('#steps')).toContainText('Robot Factory');
  expect((await linkParams(page)).get('module')).toBe('practice');

  await page.getByText('Single tasks').click();
  await expect(page.locator('input[value="WM"]')).toBeDisabled();
  await expect(page.locator('input[value="PIT"]')).toBeDisabled();
  await expect(page.locator('input[value="PILT"]')).toBeEnabled();
  await page.locator('#session').selectOption('wk4');
  await expect(page.locator('input[value="robot_gng"]')).toBeDisabled();
  await expect(page.locator('input[value="WM"]')).toBeEnabled();
  await expectNoHorizontalOverflow(page);

  await page.locator('#participantId').fill('invalid id');
  await expect(page.locator('#startButton')).toBeDisabled();
  await expect(page.locator('#copyButton')).toBeDisabled();
  await expect(page.locator('#url')).toHaveValue('');
  expect(errors).toEqual([]);
});

test('copy and open in new tab use the same module preview link', async ({ page, context }) => {
  // Keep the test off the system clipboard.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async value => { window.copiedLink = value; } },
    });
  });
  await page.goto('/');
  await page.locator('#session').selectOption('wk2');
  await page.locator('input[value="gng"]').check();
  await page.getByRole('button', { name: 'Copy' }).click();
  const copied = await page.evaluate(() => window.copiedLink);
  expect(Object.fromEntries(new URL(copied).searchParams)).toMatchObject({
    module: 'gng', session: 'wk2', preview: '1',
  });
  await page.getByLabel('Open in new tab').check();
  const opening = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Start' }).click();
  const preview = await opening;
  await expect(preview).toHaveURL(copied);
  await expect(preview.getByText('Next: the robot factory')).toBeVisible();
  await expect(page.locator('#url')).toHaveValue(copied);
});

test('a regular preview uses the selected week and keeps the study session separate from schedules', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/');
  await page.getByText('Single tasks').click();
  await page.locator('#session').selectOption('wk2');
  await page.locator('input[value="fishing_net"]').check();
  await page.locator('#sequence').selectOption('schedule_05');
  await page.locator('select[name="stimulus_set"]').selectOption('session');
  expect(Object.fromEntries(await linkParams(page))).toMatchObject({
    task: 'fishing_net', session: 'wk2', sequence: 'schedule_05', stimulus_set: 'session',
  });
  await expectNoHorizontalOverflow(page);

  await page.locator('input[value="PILT"]').check();
  await page.locator('#participantId').fill('TST-preview_2');
  await page.reload();
  expect(Object.fromEntries(await linkParams(page))).toEqual({
    preview: '1', participant_id: 'TST-preview_2', context: 'relmed', session: 'wk2', task: 'PILT',
  });
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('script[src$="/PILT/trial1_wk2.js"]')).toBeAttached();
  await expect(page.getByText('THE CARD CHOOSING GAME')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a standalone Practice questionnaire does not assume which game was played', async ({ page }) => {
  await page.goto('/experiment.html?preview=1&participant_id=TST&session=practice&task=acceptability_judgment');
  await page.locator('#jspsych-instructions-next').click();
  await expect(page.locator('.jspsych-survey-likert-preamble')).toContainText('game you have just completed');
  for (const group of ['Q0', 'Q1', 'Q2']) {
    await page.locator(`input[name="${group}"]`).first().check();
  }
  await page.locator('#jspsych-survey-likert-next').click();
  await expect(page.getByText('No data will be uploaded.')).toBeVisible();
});

test('only the preview replaces the upload notice at the end of a module', async ({ page }) => {
  // A saved bonus screen resumes at the closing message.
  const url = '/experiment.html?participant_id=TST&module=practice&session=Training&module_state=bonus_trial';
  await page.goto(url + '&preview=1');
  await expect(page.getByText('No data will be uploaded.')).toBeVisible();
  await page.locator('#jspsych-instructions-next').click();
  await expect(page.getByText('Preview complete. No data was submitted.')).toBeVisible();
  await page.goto(url);
  await expect(page.getByText(/your data will be uploaded to the secure server/)).toBeVisible();
});

test('an unknown preview session cannot silently select a Fishing Net creature set', async ({ page }) => {
  await page.goto('/experiment.html?preview=1&participant_id=TST&task=fishing_net&stimulus_set=session&session=wk9');
  await expect(page.getByText(/preview is unavailable/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to task selector' })).toBeVisible();
});

test('a Prolific simulation completes without submitting data and returns to the selector', async ({ page, context }) => {
  // Intercept even a regressed upload before it could reach the collection endpoint.
  const requests = [];
  await context.route('https://**/*', route => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto('/');
  await page.getByText('Single tasks').click();
  await page.locator('input[value="acceptability_judgment"]').check();
  await page.getByText('Prolific', { exact: true }).click();
  await page.getByText('Simulate', { exact: true }).click();
  const url = await page.locator('#url').inputValue();
  expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({
    participant_id: 'TST', task: 'acceptability_judgment', context: 'prolific', preview: '1', simulate: '1',
  });
  await page.getByRole('button', { name: 'Start simulation' }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText('Preview complete. No data was submitted.')).toBeVisible();
  const callbackCount = await page.evaluate(async () => {
    const { saveDataREDCap } = await import('/core/utils/index.js');
    let calls = 0;
    saveDataREDCap(0, {}, () => calls++);
    return calls;
  });
  expect(callbackCount).toBe(1);
  await page.getByRole('link', { name: 'Back to task selector' }).click();
  await expect(page.locator('#url')).toHaveValue(url);
  expect(requests).toEqual([]);
});
