import { type Page, expect, test } from '@playwright/test';
import { waitForChartSettled } from 'playwright-tests/helpers';

async function waitForCalc(page: Page) {
  await page.waitForTimeout(100);
  await expect(page.getByTestId('arm-main')).toHaveAttribute(
    'data-calculating',
    'false',
    { timeout: 30000 },
  );
  await waitForChartSettled(page, 'arm-main');
}

test.describe('Arm Calculator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/arm');
    await page.waitForLoadState('networkidle');
  });

  for (const [field, value] of [
    ['motor', '2'],
    ['ratio', '200'],
    ['armLength', '12'],
    ['load', '15'],
    ['minAngle', '45'],
    ['maxAngle', '135'],
    ['statorLimit', '80'],
    ['supplyLimit', '40'],
    ['statorVoltage', '10'],
    ['supplyVoltage', '10'],
    ['batteryResistance', '0.03'],
  ]) {
    test(`should match snapshot with ${field} magnitude changed`, async ({
      page,
    }) => {
      await page.getByTestId(field).fill(value);
      await waitForCalc(page);
      expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot(
        {
          name: `${field}-magnitude-changed.yaml`,
        },
      );
    });
  }

  for (const [field, value, exact] of [
    ['motor', 'NEO', true],
    ['ratio', 'Step-up', false],
    ['armLength', 'cm', false],
    ['load', 'kg', false],
    ['minAngle', 'rad', false],
    ['maxAngle', 'rad', false],
    ['statorLimit', 'A', false],
    ['supplyLimit', 'A', false],
    ['statorVoltage', 'V', false],
    ['supplyVoltage', 'V', false],
    ['batteryResistance', 'Ohm', false],
  ] satisfies [string, string, boolean][]) {
    test(`should match snapshot with ${field} unit changed`, async ({
      page,
    }) => {
      await page.getByTestId(`select${field}`).click();
      await page.getByRole('option', { name: value, exact }).click();
      await waitForCalc(page);
      expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot(
        {
          name: `${field}-unit-changed.yaml`,
        },
      );
    });
  }

  for (const [field, value, exact] of [
    ['goingUpTimeToGoal', 'min', false],
    ['goingDownTimeToGoal', 'min', false],
  ] satisfies [string, string, boolean][]) {
    test(`should match snapshot with ${field} unit changed`, async ({
      page,
    }) => {
      await page.getByTestId(`select${field}`).click();
      await page.getByRole('option', { name: value, exact }).click();
      await waitForCalc(page);
      expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot(
        {
          name: `${field}-changed.yaml`,
        },
      );
    });
  }

  for (const [field, value] of [['efficiency', '90']]) {
    test(`should match snapshot with ${field} changed`, async ({ page }) => {
      await page.getByTestId(field).fill(value);
      await waitForCalc(page);
      expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot(
        {
          name: `${field}-changed.yaml`,
        },
      );
    });
  }

  test('should match snapshot with qPosition magnitude changed', async ({
    page,
  }) => {
    await page.getByText('LQR Tuning').click();
    await page.waitForTimeout(300);
    await page.getByTestId('qPosition').fill('5');
    await waitForCalc(page);
    expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot({
      name: 'qPosition-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with feedbackDt magnitude changed', async ({
    page,
  }) => {
    await page.getByText('LQR Tuning').click();
    await page.waitForTimeout(300);
    await page.getByTestId('feedbackDt').fill('40');
    await waitForCalc(page);
    expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot({
      name: 'feedbackDt-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with feedbackDt unit changed', async ({
    page,
  }) => {
    await page.getByText('LQR Tuning').click();
    await page.waitForTimeout(300);
    await page.getByTestId('selectfeedbackDt').click();
    await page.getByRole('option', { name: 's', exact: true }).click();
    await waitForCalc(page);
    expect(await page.getByTestId('arm-main').ariaSnapshot()).toMatchSnapshot({
      name: 'feedbackDt-unit-changed.yaml',
    });
  });

  test('mechanism optimization grid renders and selected config panel appears', async ({
    page,
  }) => {
    // The optimization toggle defaults to enabled; assert it is present.
    const toggle = page.getByTestId('optimizationEnabled');
    await expect(toggle).toBeVisible();

    // The grid heading should be visible immediately while loading.
    await expect(page.getByText('Optimal Configuration Grid')).toBeVisible();

    // Wait for the optimizer worker to finish — the Badge switches from
    // "— configs" to "N configs" (a number) once results arrive.
    const configsBadge = page
      .locator('[data-slot="badge"]')
      .filter({ hasText: /\d+ configs/ });
    await expect(configsBadge).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId('maximumComfortableStatorLimit')).toHaveCount(
      0,
    );
    await expect(page.getByTestId('maximumComfortableSupplyLimit')).toHaveCount(
      0,
    );
    await expect(page.getByTestId('optimal-config-cell')).toHaveCount(9);

    // The optimizer auto-selects the recommended config, so the Selected Config
    // panel should already be visible.
    const selectedConfig = page.getByTestId('selected-config');
    await expect(selectedConfig).toBeVisible();
    await expect(page.getByText('Optimal Ratio')).toBeVisible();

    // Applying the selected configuration writes its rounded ratio and current
    // limits to the calculator inputs.
    const expectedRatio =
      (
        await selectedConfig.getByTestId('selected-config-ratio').textContent()
      )?.replace(':1', '') ?? '';
    const expectedStator =
      (
        await selectedConfig.getByTestId('selected-config-stator').textContent()
      )?.replace('A', '') ?? '';
    const expectedSupply =
      (
        await selectedConfig.getByTestId('selected-config-supply').textContent()
      )?.replace('A', '') ?? '';
    const ratioInput = page.getByTestId('ratio');
    await page.getByRole('button', { name: 'Set', exact: true }).click();
    await expect
      .poll(async () => Number(await ratioInput.inputValue()).toFixed(2))
      .toBe(expectedRatio);
    await expect(page.getByTestId('statorLimit')).toHaveValue(expectedStator);
    await expect(page.getByTestId('supplyLimit')).toHaveValue(expectedSupply);
    await expect(configsBadge).toBeVisible({ timeout: 30000 });

    // Click a grid cell button (ratio label format: "N.NN:1") to verify
    // selection is interactive.
    const firstCell = page
      .getByTestId('optimal-config-cell')
      .filter({ hasText: /\d+\.\d+:1/ })
      .first();
    await expect(firstCell).toBeVisible();
    await firstCell.click();

    // Selected Config panel remains visible after clicking a cell.
    await expect(page.getByText('Selected Config')).toBeVisible();
  });

  test('warns when the arm cannot reach its goal', async ({ page }) => {
    await page.getByTestId('load').fill('1000');
    await waitForCalc(page);
    await expect(page.getByTestId('arm-main').getByRole('alert')).toContainText(
      'Goal not reached',
    );
  });

  test('does not warn when the arm reaches its goal', async ({ page }) => {
    await waitForCalc(page);
    await expect(page.getByTestId('arm-main').getByRole('alert')).toHaveCount(
      0,
    );
  });
});
