import { expect, test } from 'playwright-tests/helpers';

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

    const shown = await page.evaluateHandle((id) => {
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
    }, output);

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
