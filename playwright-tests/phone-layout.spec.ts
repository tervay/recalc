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
