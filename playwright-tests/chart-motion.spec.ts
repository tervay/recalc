import { expect, test } from 'playwright-tests/helpers';

for (const [path, input] of [
  ['/arm', 'load'],
  ['/flywheel', 'shooterWeight'],
  ['/linear', 'load'],
  ['/motors', 'statorLimit'],
]) {
  test(`${path} redraws its chart at once, without drawing the lines in`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(path);
    const curve = page.locator('path.recharts-line-curve').first();
    await expect(curve).toHaveAttribute('d', /L|C/);

    // Recharts draws a line in by animating its dash pattern.
    const dashed = await curve.evaluateHandle((el) => {
      const seen: string[] = [];
      const chart = el.closest('.recharts-wrapper') ?? el;
      new MutationObserver(() => {
        const dash = chart
          .querySelector('path.recharts-line-curve')
          ?.getAttribute('stroke-dasharray');
        if (dash) seen.push(dash);
      }).observe(chart, { subtree: true, childList: true, attributes: true });
      return seen;
    });
    const before = await curve.getAttribute('d');
    await page.getByTestId(input).fill('23');
    await expect(curve).not.toHaveAttribute('d', before ?? '');
    await page.waitForTimeout(300);

    expect(await dashed.jsonValue()).toEqual([]);
  });
}
