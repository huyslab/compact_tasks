import { test, expect } from '@playwright/test';
import { captureShot, expectNoPageErrors, orientationOf, patchWebkitTouchPoints, sanitize, trackPageErrors } from './helpers.js';

// tasks/piggy-banks/vigour-instructions.js: FR = 5, demo unlocks "Continue" at shakeCount === FR + 1.
const DEMO_UNLOCK_TAPS = 6;
// tasks/piggy-banks/vigour-utils.js: VIGOUR_TRIALS ratios are 1, 8, or 16 presses-per-coin;
// this comfortably covers the largest with margin so a reward triggers regardless of trial.
const MAX_RATIO_TAPS = 20;
// tasks/reversal/styles.css: --animation-duration: 0.35s drives the coin-toss keyframes
// (top 60% -> 10% at 50% -> 100% at completion). Waiting half that lands on the 50% keyframe,
// where the coin is clearly visible mid-flight, rather than at its hidden start (t=0) or
// after it has fallen back off-screen (t=350ms+).
const REVERSAL_COIN_ANIMATION_MS = 350;

async function tapOrClick(locator, hasTouch) {
  if (hasTouch) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

/**
 * Clicks through the touch-only orientation hint before task-specific instructions begin.
 * api/utils.js createTaskTimeline inserts this "Got it" trial after stimulus preloading;
 * desktop/non-touch skips it entirely.
 */
async function passOrientationHint(page, hasTouch) {
  if (hasTouch) {
    await page.getByRole('button', { name: 'Got it' }).click();
  }
}

/**
 * Drives a real (non-simulate) run of the vigour task far enough to deterministically
 * capture two moments simulate mode can't reliably land on: the static rules/instructions
 * text, and an actual coin-reward feedback moment.
 *
 * #piggy-container is reused by the interactive instructions demo, the "tap to begin"
 * confirmation, and the real trial - each screenshot below targets the one that matters at
 * that point in the timeline (see the readySelector comment in support/task-config.js for
 * why the real trial needs the `:not(:has(#instruction-container))` qualifier).
 */
async function vigourJourney(page, testInfo, hasTouch) {
  await passOrientationHint(page, hasTouch);

  // Interactive instructions demo: "Continue" only unlocks after DEMO_UNLOCK_TAPS taps.
  const demoPiggy = page.locator('#piggy-container');
  await expect(demoPiggy, 'instructions demo piggy bank should appear').toBeVisible({ timeout: 15000 });
  for (let i = 0; i < DEMO_UNLOCK_TAPS; i++) {
    await tapOrClick(demoPiggy, hasTouch);
  }
  await page.locator('#continue-button').click();

  // Static rules pages (jsPsychInstructions) - the actual instructions text.
  await expect(page.locator('#jspsych-instructions-next'), 'rules instructions page should appear').toBeVisible({
    timeout: 15000,
  });
  await captureShot(page, testInfo, 'vigour', 'instructions');
  await page.locator('#jspsych-instructions-next').click(); // page 2 of 2
  await page.locator('#jspsych-instructions-next').click(); // -> startConfirmation

  // "Tap the piggy bank to begin" confirmation screen.
  await expect(demoPiggy, 'start-confirmation piggy bank should appear').toBeVisible({ timeout: 15000 });
  await tapOrClick(demoPiggy, hasTouch);

  // Real trial: tap enough times to guarantee a reward regardless of this trial's ratio.
  const trialPiggy = page.locator('.experiment-wrapper:not(:has(#instruction-container)) #piggy-container');
  await expect(trialPiggy, 'real trial piggy bank should appear').toBeVisible({ timeout: 15000 });
  for (let i = 0; i < MAX_RATIO_TAPS; i++) {
    await tapOrClick(trialPiggy, hasTouch);
  }
  await expect(page.locator('.vigour_coin').first(), 'a coin should drop after enough presses').toBeVisible({
    timeout: 5000,
  });
  await captureShot(page, testInfo, 'vigour', 'feedback');
}

/**
 * Drives a real (non-simulate) run of the reversal task through to the static instructions
 * page and one real trial's coin-reveal feedback, branching on touch vs keyboard input the
 * same way the app itself does (task.js reversalInstructions / plugin-reversal.js).
 */
async function reversalJourney(page, testInfo, hasTouch) {
  await passOrientationHint(page, hasTouch);

  // Static rules pages (jsPsychInstructions) - wording differs by touch vs keyboard, both real.
  await expect(page.locator('#jspsych-instructions-next'), 'rules instructions page should appear').toBeVisible({
    timeout: 15000,
  });
  await captureShot(page, testInfo, 'reversal', 'instructions');
  await page.locator('#jspsych-instructions-next').click(); // page 2 of 2
  await page.locator('#jspsych-instructions-next').click(); // -> ready screen

  // Ready screen: tap either squirrel (touch) or press both arrow keys at once (keyboard).
  if (hasTouch) {
    await expect(page.locator('#rev-tap-left'), 'touch ready screen tap zone should appear').toBeVisible({
      timeout: 15000,
    });
    await page.locator('#rev-tap-left').tap();
  } else {
    await expect(page.locator('img[src*="2_finger_keys"]'), 'keyboard ready screen should appear').toBeVisible({
      timeout: 15000,
    });
    await Promise.all([page.keyboard.down('ArrowLeft'), page.keyboard.down('ArrowRight')]);
    await page.waitForTimeout(50); // hold both keys down together long enough to register as simultaneous
    await Promise.all([page.keyboard.up('ArrowLeft'), page.keyboard.up('ArrowRight')]);
  }

  // Real trial: respond once, then catch the coin reveal. triggerCoinAnimation sets
  // opacity:1 immediately on response, but the coin-toss CSS animation rises then falls
  // back past the bottom edge - screenshotting at t=0 catches it still at its hidden resting
  // position, and waiting past REVERSAL_COIN_ANIMATION_MS catches it already fallen off-screen.
  const stimulus = page.locator('.reversal-stimuli:has(#rev-coin-left)');
  await expect(stimulus, 'real trial stimulus should appear').toBeVisible({ timeout: 15000 });
  if (hasTouch) {
    await page.locator('#rev-tap-left').tap();
  } else {
    await page.keyboard.press('ArrowLeft');
  }
  await expect(page.locator('#rev-coin-left'), 'chosen-side coin should reveal after a response').toHaveCSS(
    'opacity',
    '1',
    { timeout: 5000 }
  );
  await page.waitForTimeout(REVERSAL_COIN_ANIMATION_MS / 2);
  await captureShot(page, testInfo, 'reversal', 'feedback');
}

/**
 * Drives a real (non-simulate) run of the medication questionnaire through all five
 * questions, taking whichever path the plugin chose for this device: the on-screen keypad
 * and taps, or a typed field and the keyboard (plugin-medication-question.js usesKeyboard).
 * The answers entered here are read back out of jsPsych at the end, so this covers the
 * screens, the input-mode branch, and what each branch actually records.
 */
async function medicationQuestionnaireJourney(page, testInfo, hasTouch) {
  const screen = page.locator('.medq-screen');
  await expect(screen, 'the first screen should appear').toBeVisible({ timeout: 15000 });

  // Ask the page which branch it took rather than guessing from the device: emulated
  // pointer/hover media features are not a reliable stand-in for the real decision.
  const keyboardMode = await screen.evaluate((el) => el.classList.contains('medq-keyboard'));
  const advance = async () => {
    if (keyboardMode) {
      await page.keyboard.press('Enter');
    } else {
      await tapOrClick(page.locator('#medq-continue'), hasTouch);
    }
  };

  // Screens slide in by adding this class a frame after they are built; a screen stuck
  // without it would be invisible or mid-transition.
  await expect(screen, 'the screen should have slid in').toHaveClass(/medq-screen-in/, { timeout: 5000 });
  await captureShot(page, testInfo, 'medication-questionnaire', 'intro');
  await advance();

  // 1. Name of the medicine - typed on whichever keyboard the device has.
  const nameField = page.locator('#medq-text');
  await expect(nameField, 'the medicine name field should appear').toBeVisible({ timeout: 15000 });
  await expect(
    page.locator('#medq-continue'),
    'continue should stay disabled until the name has been entered'
  ).toBeDisabled();
  if (!keyboardMode) await nameField.tap();
  await nameField.fill('Sertraline');
  await expect(page.locator('#medq-continue'), 'continue should unlock once a name is entered').toBeEnabled();
  await advance();

  // 2. Strength of one pill - the keypad on a touchscreen, a typed field otherwise.
  const keypad = page.locator('.medq-keypad');
  const typedNumber = page.locator('#medq-number');
  if (keyboardMode) {
    await expect(typedNumber, 'keyboard mode should offer a typed number field').toBeVisible({ timeout: 15000 });
    await expect(keypad, 'keyboard mode should not render the keypad').toHaveCount(0);
    await typedNumber.fill('12a5');
    await expect(typedNumber, 'letters should be dropped as the number is typed').toHaveValue('125');
  } else {
    await expect(keypad, 'touch mode should offer the on-screen keypad').toBeVisible({ timeout: 15000 });
    await expect(typedNumber, 'touch mode should not render the typed number field').toHaveCount(0);
    await page.locator('.medq-key[data-key="1"]').tap();
    await page.locator('.medq-key[data-key="2"]').tap();
    await page.locator('.medq-key[data-key="9"]').tap();
    await page.locator('.medq-key[data-key="del"]').tap();
    await page.locator('.medq-key[data-key="5"]').tap();
    await expect(page.locator('#medq-keypad-value'), 'the keypad readout should track the keys pressed').toHaveText(
      '125'
    );
  }
  await captureShot(page, testInfo, 'medication-questionnaire', 'dose');
  await advance();

  // 3. Pills per day - take the "5 or more" option, which swaps this same screen for a
  // number entry rather than moving on.
  const options = page.locator('.medq-choice');
  await expect(options.first(), 'the pills-per-day options should appear').toBeVisible({ timeout: 15000 });
  await captureShot(page, testInfo, 'medication-questionnaire', 'options');
  if (keyboardMode) {
    await page.keyboard.press('5'); // number keys pick an option outright
    await expect(typedNumber, '"5 or more" should reveal a number entry').toBeVisible({ timeout: 5000 });
    await typedNumber.fill('7');
  } else {
    await options.last().tap();
    await expect(keypad, '"5 or more" should reveal the keypad').toBeVisible({ timeout: 5000 });
    await page.locator('.medq-key[data-key="7"]').tap();
  }
  await advance();

  // 4. Start date - day, month and year, each optional.
  await expect(page.locator('.medq-date'), 'the date selects should appear').toBeVisible({ timeout: 15000 });
  await page.locator('#medq-day').selectOption('3');
  await page.locator('#medq-month').selectOption('11');
  await page.locator('#medq-year').selectOption('2022');
  await captureShot(page, testInfo, 'medication-questionnaire', 'date');
  await advance();

  // 5. Other medicines - the yes/no gate, then the list built one item at a time.
  const yesButton = page.locator('#medq-list-yes');
  await expect(yesButton, 'the yes/no gate should appear').toBeVisible({ timeout: 15000 });
  if (keyboardMode) {
    await page.keyboard.press('1');
  } else {
    await yesButton.tap();
  }

  const listField = page.locator('#medq-list-input');
  await expect(listField, 'answering yes should reveal the list field').toBeVisible({ timeout: 5000 });
  for (const medicine of ['Ibuprofen', 'Metformin', 'Mistake']) {
    if (!keyboardMode) await listField.tap();
    await listField.fill(medicine);
    if (keyboardMode) {
      await page.keyboard.press('Enter'); // adds the item without leaving the screen
    } else {
      await page.locator('#medq-list-add').tap();
    }
  }
  await expect(page.locator('.medq-chip'), 'each added medicine should appear as a chip').toHaveCount(3);
  await tapOrClick(page.locator('.medq-chip').last().locator('.medq-chip-remove'), hasTouch);
  await expect(page.locator('.medq-chip'), 'removing a chip should drop that medicine').toHaveCount(2);
  await captureShot(page, testInfo, 'medication-questionnaire', 'list');
  await tapOrClick(page.locator('#medq-continue'), hasTouch);

  // What the run actually recorded. Answers are committed as each screen leaves, so this is
  // also where a screen that silently failed to record, or recorded twice, would show up.
  await expect(page.locator('#display_element'), 'the questionnaire should finish').toContainText(
    'Questionnaire complete',
    { timeout: 15000 }
  );
  const recorded = await page.evaluate(() =>
    window.jsPsych.data
      .get()
      .values()
      .map((trial) => ({
        name: trial.question_name,
        response: trial.response,
        input_mode: trial.input_mode,
      }))
  );

  expect(recorded, 'every question should be recorded exactly once, in order').toEqual([
    { name: 'medication_questionnaire_intro', response: null, input_mode: keyboardMode ? 'keyboard' : 'touch' },
    { name: 'medication_name', response: 'Sertraline', input_mode: keyboardMode ? 'keyboard' : 'touch' },
    { name: 'medication_dose_mg', response: 125, input_mode: keyboardMode ? 'keyboard' : 'touch' },
    { name: 'pills_per_day', response: 7, input_mode: keyboardMode ? 'keyboard' : 'touch' },
    {
      name: 'medication_start_date',
      response: { day: 3, month: 11, year: 2022 },
      input_mode: keyboardMode ? 'keyboard' : 'touch',
    },
    {
      name: 'other_medications',
      response: ['Ibuprofen', 'Metformin'],
      input_mode: keyboardMode ? 'keyboard' : 'touch',
    },
  ]);
}

/**
 * Drives a real (non-simulate) run of the fishing net task through spatial warm-up,
 * instructions, compact practice, the 4-question comprehension quiz, and Trial 1 of
 * schedule_03 (verifying recorded data for spatial probes and decision state).
 */
async function fishingNetJourney(page, testInfo, hasTouch) {
  await passOrientationHint(page, hasTouch);

  const expectPageToFit = async () => {
    const card = page.locator('.fn-instructions-host, .fn-quiz-question');
    await expect(card).not.toContainText(/bonus/i);
    const overflow = await card.evaluate(el => Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth));
    expect(overflow, 'the example, prompt and controls should fit together').toBeLessThanOrEqual(1);
  };

  // Spatial instructions (3 pages)
  await expect(page.locator('#jspsych-instructions-next'), 'spatial instructions should appear').toBeVisible({
    timeout: 15000,
  });
  await captureShot(page, testInfo, 'fishing-net', 'instructions');
  for (let i = 0; i < 3; i++) {
    await expectPageToFit();
    if (i === 2) await expect(page.locator('.fn-click-marker')).toBeVisible();
    await page.locator('#jspsych-instructions-next').click();
  }

  // Helper to complete 3 spatial recall probes on the current trial
  const completeSpatialTrial = async () => {
    const goBtn = page.locator('#fn-go-btn');
    await expect(goBtn, 'spatial Go button should appear').toBeVisible({ timeout: 15000 });
    await tapOrClick(goBtn, hasTouch);

    for (let step = 1; step <= 3; step++) {
      const stepBadge = page.locator('.fn-probe-step', { hasText: `${step}/3` });
      await expect(stepBadge, `spatial probe ${step}/3 should appear`).toBeVisible({ timeout: 15000 });
      if (step === 1) {
        const maskState = await page.evaluate(() => {
          const mask = document.querySelector('.fn-recall-mask');
          const scenery = document.querySelector('.fn-ocean-scenery');
          return {
            maskOpacity: mask ? getComputedStyle(mask).opacity : null,
            sceneryOpacity: scenery ? getComputedStyle(scenery).opacity : null,
          };
        });
        expect(maskState.maskOpacity, 'recall visual mask should be active during spatial recall').toBe('1');
        expect(Number(maskState.sceneryOpacity), 'ocean scenery stays visible beneath darker ocean filter').toBeGreaterThan(0.8);
      }
      const arena = page.locator('#fn-recall-arena');
      const box = await arena.boundingBox();
      const pos = { x: box.width * (0.25 + step * 0.18), y: box.height * 0.5 };
      if (hasTouch) {
        await arena.tap({ position: pos });
      } else {
        await arena.click({ position: pos });
      }
    }
  };

  // Spatial warm-up trial
  await completeSpatialTrial();

  // Main fishing rules instructions (4 pages)
  await expect(page.locator('#jspsych-instructions-next'), 'main fishing instructions should appear').toBeVisible({
    timeout: 15000,
  });
  for (let i = 0; i < 4; i++) {
    await expectPageToFit();
    if (i === 1) {
      await expect(page.locator('.fn-example-row')).toHaveCount(3);
      await captureShot(page, testInfo, 'fishing-net', 'switching');
    }
    await page.locator('#jspsych-instructions-next').click();
  }

  // Quiz illustrations use the same rows. Only choose inside the playable stage.
  const practiceChoices = page.locator('.fn-wrapper .fn-option-row');
  for (let guard = 0; guard < 1200; guard++) {
    if ((await page.locator('.fn-quiz-choice').count()) > 0) break;

    if ((await page.locator('#fn-start-block-btn').count()) > 0) {
      await expect(page.locator('.fn-prompt-sub')).toContainText('Your score resets after practice.');
      await tapOrClick(page.locator('#fn-start-block-btn'), hasTouch);
    } else if ((await page.locator('#fn-go-btn').count()) > 0) {
      await tapOrClick(page.locator('#fn-go-btn'), hasTouch);
    } else if ((await page.locator('#fn-recall-arena:has(#fn-click-marker[hidden])').count()) > 0) {
      const arena = page.locator('#fn-recall-arena');
      const box = await arena.boundingBox().catch(() => null);
      if (box) {
        const pos = { x: box.width * 0.5, y: box.height * 0.5 };
        if (hasTouch) {
          await arena.tap({ position: pos }).catch(() => {});
        } else {
          await arena.click({ position: pos }).catch(() => {});
        }
      }
      await page.waitForTimeout(60);
    } else if ((await practiceChoices.count()) > 0) {
      await expect(page.locator('.fn-decision-banner')).toContainText(hasTouch ? 'Tap' : 'Click');
      const bestIdx = await practiceChoices.locator('.fn-offer-bar').evaluateAll(bars => {
        let best = 0;
        let bestVal = -Infinity;
        bars.forEach((b, idx) => {
          const v = parseFloat(b.dataset.signedUnits || '0');
          if (v > bestVal) {
            bestVal = v;
            best = idx;
          }
        });
        return best;
      });
      await tapOrClick(practiceChoices.nth(bestIdx), hasTouch);
    } else if ((await page.locator('#fn-click-again-arena').count()) > 0) {
      await tapOrClick(page.locator('#fn-click-again-arena'), hasTouch);
    } else if ((await page.locator('#fn-finish-block-btn').count()) > 0) {
      await tapOrClick(page.locator('#fn-finish-block-btn'), hasTouch);
    } else {
      await page.waitForTimeout(80);
    }
  }

  // 4-question comprehension quiz (correct indices: 2, 1, 2, 0)
  for (const [qIdx, correctIdx] of [2, 1, 2, 0].entries()) {
    const choices = page.locator('.fn-quiz-choice');
    await expect(choices.first(), 'quiz choice should appear').toBeVisible({ timeout: 15000 });
    await expectPageToFit();
    if (qIdx === 0) {
      await captureShot(page, testInfo, 'fishing-net', 'quiz');
    }
    await tapOrClick(choices.nth(correctIdx), hasTouch);
  }

  // Ready screen -> start main game
  await expect(page.getByRole('heading', { name: 'Practice complete' })).toBeVisible({ timeout: 15000 });
  const startGameBtn = page.getByRole('button', { name: 'Start main game' });
  await expect(startGameBtn).toBeVisible();
  await tapOrClick(startGameBtn, hasTouch);

  // Main task Block 1 start_block
  const startBlockBtn = page.locator('#fn-start-block-btn');
  await expect(startBlockBtn, 'main Block 1 start screen should appear').toBeVisible({ timeout: 15000 });
  await tapOrClick(startBlockBtn, hasTouch);

  // Main task Block 1 Trial 1: spatial attention + choice (assert zero porthole shift across phases)
  await expect(page.locator('#fn-go-btn'), 'spatial Go button should appear').toBeVisible({ timeout: 15000 });
  const goMaskOpacity = await page.evaluate(() => {
    const mask = document.querySelector('.fn-recall-mask');
    return mask ? getComputedStyle(mask).opacity : null;
  });
  expect(goMaskOpacity, 'murky mask should be hidden on Go screen').toBe('0');
  const spatialPortholeBox = await page.locator('.fn-porthole').boundingBox();
  await completeSpatialTrial();

  const liveDecision = page.locator('.fn-stage[data-live-trial="true"][data-subphase="decision"]');
  await expect(liveDecision, 'live decision screen should appear').toBeVisible({ timeout: 15000 });
  await expect(liveDecision.locator('.fn-decision-banner')).toHaveCount(0);
  const decisionMaskOpacity = await page.evaluate(() => {
    const mask = document.querySelector('.fn-recall-mask');
    return mask ? getComputedStyle(mask).opacity : null;
  });
  expect(decisionMaskOpacity, 'murky/bubbled mask should stay active on decision screen').toBe('1');
  const decisionPortholeBox = await page.locator('.fn-porthole').boundingBox();
  expect(
    Math.abs(decisionPortholeBox.y - spatialPortholeBox.y),
    `ocean viewport should not shift vertically between spatial (${spatialPortholeBox.y}) and decision (${decisionPortholeBox.y})`
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(decisionPortholeBox.height - spatialPortholeBox.height),
    'ocean viewport height should stay identical between spatial and decision'
  ).toBeLessThanOrEqual(0.5);

  if (!hasTouch) {
    await page.locator('.fn-option-row').first().hover();
  }
  await captureShot(page, testInfo, 'fishing-net', 'decision');
  await tapOrClick(page.locator('.fn-option-row').first(), hasTouch);

  const liveUpdate = page.locator('.fn-stage[data-live-trial="true"][data-subphase^="update_"]');
  await expect(liveUpdate, 'outcome update screen should appear after choice').toBeVisible({ timeout: 15000 });
  const updateMaskOpacity = await page.evaluate(() => {
    const mask = document.querySelector('.fn-recall-mask');
    return mask ? getComputedStyle(mask).opacity : null;
  });
  expect(updateMaskOpacity, 'murky/bubbled mask should stay active during outcome feedback').toBe('1');

  // Wait for Trial 1 net update to finish and "Click/Tap to fish again" prompt to appear
  const clickAgain = page.locator('#fn-click-again-arena');
  await expect(clickAgain, 'Click/Tap to fish again prompt should appear after Trial 1 update').toBeVisible({
    timeout: 15000,
  });
  const clickAgainMaskOpacity = await page.evaluate(() => {
    const mask = document.querySelector('.fn-recall-mask');
    return mask ? getComputedStyle(mask).opacity : null;
  });
  expect(clickAgainMaskOpacity, 'murky/bubbled mask should clear on Click to fish again screen').toBe('0');
  await tapOrClick(clickAgain, hasTouch);

  // Then Trial 2 Go screen should appear (matching PsychoJS double-click inter-trial flow)
  await expect(page.locator('#fn-go-btn'), 'Trial 2 Go screen should appear after Click to fish again').toBeVisible({
    timeout: 15000,
  });

  // Verify Trial 1 recorded jsPsych data matches schedule_03 Block 1 Trial 1
  const recordedTrial1 = await page.evaluate(() => {
    const trials = window.jsPsych.data.get().filter({ trialphase: 'fishing_net' }).values();
    return trials[0] || null;
  });

  expect(recordedTrial1).toBeTruthy();
  expect(recordedTrial1.goal_size).toBe(34);
  expect(recordedTrial1.switch_trial).toBe(0);
  expect(recordedTrial1.bucket_contents).toBeGreaterThan(0);
  expect(recordedTrial1.spatial_probes).toHaveLength(3);
  if (!hasTouch) {
    expect(recordedTrial1.pointer_type).toBe('mouse');
  }
}

const JOURNEYS = {
  vigour: vigourJourney,
  reversal: reversalJourney,
  'medication-questionnaire': medicationQuestionnaireJourney,
  'fishing-net': fishingNetJourney,
};

/**
 * Registers a real-interaction (non-simulate) walkthrough that captures the instructions
 * text and an in-task feedback/coin moment - checkpoints simulate mode can't reliably land
 * on (see support/render-check.js for the broad, fast, simulate-mode device-matrix check).
 * Runs on a small curated device subset (see playwright.config.js JOURNEY_DEVICES) since
 * real click/tap/keypress choreography is slower and more device-flow-specific than the
 * simulate-mode rendering check.
 */
export function defineTaskJourneyTest(taskKey, taskConfig) {
  // Most journeys capture instructions text and an in-task feedback moment; a task whose
  // walkthrough covers something else (the questionnaire answers every question) can name
  // its own checkpoints via journeyTitle.
  const title = taskConfig.journeyTitle || `${taskKey} instructions and feedback render correctly`;

  test(title, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await patchWebkitTouchPoints(page);

    const participantId = `journey_${sanitize(testInfo.project.name)}_${taskKey}`;
    await page.goto(`${taskConfig.url}?participant_id=${participantId}`);

    const hasTouch = await page.evaluate(() => navigator.maxTouchPoints > 0);

    // Unlike the rendering matrix (which deliberately checks both orientations), a journey
    // should exercise the task the way a real participant actually would: in ITS preferred
    // orientation. Phone projects default to portrait, which would otherwise hit the
    // rotate-overlay gate for reversal (landscape-preferred) and hang waiting for content
    // that's blocked behind it.
    const viewport = page.viewportSize();
    if (viewport && taskConfig.preferredOrientation && orientationOf(viewport) !== taskConfig.preferredOrientation) {
      await page.setViewportSize({ width: viewport.height, height: viewport.width });
    }

    await JOURNEYS[taskKey](page, testInfo, hasTouch);

    expectNoPageErrors(errors);
  });
}
