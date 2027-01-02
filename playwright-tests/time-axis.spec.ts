import { expect, test, waitForChartSettled } from 'playwright-tests/helpers';

for (const name of ['arm', 'flywheel', 'linear']) {
  test(`/${name} spaces its time axis evenly from zero`, async ({ page }) => {
    await page.goto(`/${name}`);
    await waitForChartSettled(page, `${name}-main`);
    const ticks = await page
      .locator('.recharts-wrapper')
      .first()
      .locator('.recharts-xAxis-tick-labels text')
      .allTextContents();

    const times = ticks.map(Number);
    expect(times[0]).toBe(0);
    // The last tick is the end of the run, so it may fall short of a full step.
    const steps = times.slice(1, -1).map((time, i) => time - times[i]);
    expect(steps.length).toBeGreaterThan(1);
    for (const step of steps) expect(step).toBeCloseTo(steps[0], 3);
  });
}
