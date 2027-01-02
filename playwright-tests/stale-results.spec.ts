import type { Page } from '@playwright/test';
import { expect, test } from 'playwright-tests/helpers';

/** Every text the element goes through from now on, or 'missing' while gone. */
function recordText(page: Page, testId: string) {
  return page.evaluateHandle((id) => {
    const texts: string[] = [];
    const record = () => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      const text = el?.textContent ?? 'missing';
      if (texts.at(-1) !== text) texts.push(text);
    };
    record();
    new MutationObserver(record).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    return texts;
  }, testId);
}

/** Each page, the output to watch, and an input whose edit reruns it. */
const PAGES = [
  { path: '/arm', output: 'goingUpTimeToGoal', input: 'load' },
  { path: '/linear', output: 'timeToGoal', input: 'load' },
  { path: '/flywheel', output: 'spinupTime', input: 'shooterWeight' },
];

for (const { path, output, input } of PAGES) {
  test(`${path} keeps the last result on screen until the new one is ready`, async ({
    page,
  }) => {
    await page.goto(path);
    const value = page.getByTestId(output);
    await expect(value).toHaveText(/^0\.[0-9]*[1-9][0-9]*$/);
    const before = await value.textContent();

    const shown = await recordText(page, output);

    await page.getByTestId(input).fill('12');
    await expect
      .poll(async () => (await shown.jsonValue()).at(-1))
      .not.toBe(before);

    // Anything between the two, such as 0.000, would read as a real answer.
    await expect(page.locator('[data-calculating="true"]')).toHaveCount(0);
    expect(await shown.jsonValue()).toEqual([
      before,
      await value.textContent(),
    ]);
  });
}

test.describe('/ratio-finder', () => {
  const SEARCH_TIMEOUT = 30_000;

  test('says it is searching, not that nothing was found', async ({ page }) => {
    await page.goto('/ratio-finder');
    await expect(page.getByText('Searching for solutions')).toBeVisible();
    await expect(page.getByTestId('gearbox-list')).toBeVisible({
      timeout: SEARCH_TIMEOUT,
    });
  });

  test('keeps the old list on screen during a new search', async ({ page }) => {
    await page.goto('/ratio-finder');
    const list = page.getByTestId('gearbox-list');
    await expect(list).toBeVisible({ timeout: SEARCH_TIMEOUT });
    const shown = await recordText(page, 'gearbox-list');

    await page.getByTestId('reduction-magnitude').fill('35');
    await expect(list).toContainText('35.00:1', { timeout: SEARCH_TIMEOUT });

    expect(await shown.jsonValue()).not.toContain('missing');
  });
});
