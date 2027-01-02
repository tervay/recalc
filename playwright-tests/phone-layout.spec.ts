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

for (const { path, field } of [
  { path: '/linear', field: 'ratio' },
  { path: '/ratio-finder', field: 'reduction-magnitude' },
]) {
  test(`${path} shows the whole ratio on a phone`, async ({ page }) => {
    await page.goto(path);
    const input = page.getByTestId(field);
    await input.fill('12.75');
    const [text, box] = await input.evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
    ]);
    expect(text).toBeLessThanOrEqual(box);
  });
}
