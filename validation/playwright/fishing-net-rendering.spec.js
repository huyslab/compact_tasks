import { expect } from '@playwright/test';
import { defineTaskRenderingTest } from './support/render-check.js';
import { TASKS } from './support/task-config.js';

defineTaskRenderingTest('fishing-net', {
  ...TASKS.fishing_net,
  extraChecks: async (page) => {
    // Assert no vertical overflow beyond viewport height
    const overflowY = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }));
    expect(
      overflowY.scrollHeight,
      `page should not overflow vertically: scrollHeight=${overflowY.scrollHeight} clientHeight=${overflowY.clientHeight}`
    ).toBeLessThanOrEqual(overflowY.clientHeight + 1);

    // Assert HUD displays the 100-trial cap
    await expect(page.locator('#fn-hud-remaining')).toContainText('/100');

    // Assert oval submarine window and non-blocking underwater scenery layer render
    await expect(page.locator('.fn-sub-window')).toHaveCount(1);
    const scenery = page.locator('.fn-ocean-scenery');
    await expect(scenery).toHaveCount(1);
    const sceneryPointerEvents = await scenery.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(sceneryPointerEvents).toBe('none');

    // Require landing on the decision subphase so we verify both offer bars and the net bar
    const offerBars = page.locator('.fn-offer-bar');
    await expect(offerBars, 'decision screen should render 3 offer bars').toHaveCount(3, { timeout: 250 });

    const netTarget = page.locator('.fn-net-target');
    await expect(netTarget, 'decision screen should render the target net bar').toHaveCount(1);

    // Verify 1:1 unit-to-pixel scale and flat sharp-cornered bar styling
    const scaleMetrics = await page.evaluate(() => {
      const target = document.querySelector('.fn-net-target');
      const targetStyle = getComputedStyle(target);
      const targetUnits = parseFloat(target.dataset.units);
      const targetWidth = target.getBoundingClientRect().width;
      const targetPxPerUnit = targetWidth / targetUnits;

      const offers = Array.from(document.querySelectorAll('.fn-offer-bar')).map((bar) => {
        const s = getComputedStyle(bar);
        const units = parseFloat(bar.dataset.units);
        const width = bar.getBoundingClientRect().width;
        return {
          units,
          width,
          expectedWidth: units * targetPxPerUnit,
          borderRadius: s.borderRadius,
          boxShadow: s.boxShadow,
        };
      });

      const rows = Array.from(document.querySelectorAll('.fn-option-row')).map((row) => {
        const r = row.getBoundingClientRect();
        return { width: r.width, height: r.height };
      });

      return {
        targetUnits,
        targetWidth,
        targetPxPerUnit,
        targetBorderRadius: targetStyle.borderRadius,
        targetBoxShadow: targetStyle.boxShadow,
        offers,
        rows,
      };
    });

    expect(scaleMetrics.targetPxPerUnit).toBeGreaterThan(0);
    expect(scaleMetrics.targetBorderRadius).toBe('0px');
    expect(scaleMetrics.targetBoxShadow).toBe('none');
    expect(scaleMetrics.rows).toHaveLength(3);
    const refRow = scaleMetrics.rows[0];
    for (const row of scaleMetrics.rows) {
      expect(
        Math.abs(row.width - refRow.width),
        `choice rows should share equal hit width (${row.width} vs ${refRow.width})`
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(row.height - refRow.height),
        `choice rows should share equal hit height (${row.height} vs ${refRow.height})`
      ).toBeLessThanOrEqual(0.5);
    }
    for (const offer of scaleMetrics.offers) {
      expect(offer.borderRadius).toBe('0px');
      expect(offer.boxShadow).toBe('none');
      expect(
        Math.abs(offer.width - offer.expectedWidth),
        `offer bar width (${offer.width}px for ${offer.units} units) should match net scale (${offer.expectedWidth}px)`
      ).toBeLessThanOrEqual(1.5);
    }
  },
});
