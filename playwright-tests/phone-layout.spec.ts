import { expect, test } from 'playwright-tests/helpers';

test.use({ viewport: { width: 390, height: 844 } });

for (const path of ['/belts', '/intake']) {
  test(`${path} fits a phone without scrolling sideways`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const [content, screen] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(content).toBeLessThanOrEqual(screen);
  });
}

for (const { path, field, value } of [
  { path: '/flywheel', field: 'derivedShooterMoi' },
  { path: '/flywheel', field: 'derivedBallMoi' },
  { path: '/linear', field: 'ratio', value: '12.75' },
  { path: '/ratio-finder', field: 'reduction-magnitude', value: '12.75' },
]) {
  test(`${path} shows all of ${field} on a phone`, async ({ page }) => {
    await page.goto(path);
    const input = page.getByTestId(field);
    if (value !== undefined) await input.fill(value);
    const [text, box] = await input.evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
    ]);
    expect(text).toBeLessThanOrEqual(box);
  });
}
