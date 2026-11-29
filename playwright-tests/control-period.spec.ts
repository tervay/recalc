import { expect, test } from '@playwright/test';

for (const calculator of ['linear', 'arm', 'flywheel']) {
  test.describe(`${calculator} control loop period`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${calculator}`);
      await page.waitForLoadState('networkidle');
      await page.getByText('LQR Tuning').click();
    });

    test('defaults to 1', async ({ page }) => {
      await expect(page.getByTestId('feedbackDt')).toHaveValue('1');
    });

    test('defaults to milliseconds', async ({ page }) => {
      await expect(page.getByTestId('selectfeedbackDt')).toHaveText('ms');
    });
  });
}
