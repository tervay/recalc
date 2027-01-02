import { expect, test } from 'playwright-tests/helpers';

for (const { path, center } of [
  { path: '/belts', center: 'Center' },
  { path: '/chains', center: 'Distance' },
]) {
  test(`${path} explains a target that fits nothing instead of showing zeros`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByTestId(`smaller${center}`)).toBeVisible();

    // A 200-tooth wheel is wider than the default 5 in target.
    await page.getByTestId('p1Teeth').fill('200');

    for (const size of ['smaller', 'larger']) {
      await expect(page.getByTestId(`${size}NoFit`)).toContainText(
        'They need at least',
      );
      await expect(page.getByTestId(`${size}${center}`)).toHaveCount(0);
    }
    await expect(page.getByText('Suggested')).toHaveCount(0);
  });
}

test('/belts says when a custom belt is too short', async ({ page }) => {
  await page.goto('/belts');
  await page.getByTestId('enableCustomBelt').click();
  await page.getByTestId('specificBeltTeeth').fill('15');
  await expect(page.getByTestId('customNoFit')).toContainText('too short');
});
