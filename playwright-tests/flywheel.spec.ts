import { type Page, expect, test } from '@playwright/test';
import { waitForChartSettled } from 'playwright-tests/helpers';

async function waitForCalc(page: Page) {
  await page.waitForTimeout(100);
  await expect(page.getByTestId('flywheel-main')).toHaveAttribute(
    'data-calculating',
    'false',
    { timeout: 30000 },
  );
  await waitForChartSettled(page, 'flywheel-main');
}

test.describe('Flywheel Calculator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/flywheel');
    await page.waitForLoadState('networkidle');
  });

  for (const [field, value] of [
    ['statorLimit', '50'],
    ['supplyLimit', '10'],
    ['supplyVoltage', '10'],
    ['batteryResistance', '0.03'],
    ['shooterDiameter', '4'],
    ['shooterWeight', '2'],
    ['shooterTargetSpeed', '2000'],
    ['projectileDiameter', '2'],
    ['projectileWeight', '1'],
    ['motor', '1'],
  ]) {
    test(`should match snapshot with ${field} magnitude changed`, async ({
      page,
    }) => {
      await page.getByTestId(field).fill(value);
      await waitForCalc(page);
      expect(
        await page.getByTestId('flywheel-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-magnitude-changed.yaml`,
      });
    });
  }

  for (const [field, value, exact] of [
    ['statorLimit', 'A', false],
    ['supplyLimit', 'A', false],
    ['supplyVoltage', 'V', false],
    ['batteryResistance', 'Ohm', false],
    ['shooterDiameter', 'cm', false],
    ['shooterWeight', 'kg', false],
    ['shooterTargetSpeed', 'rpm', false],
    ['projectileDiameter', 'cm', false],
    ['projectileWeight', 'kg', false],
    ['ballExitVelocity', 'm/s', false],
    ['recoveryTime', 's', true],
    ['motor', 'NEO', true],
    ['ratio', 'Step-up', false],
  ] satisfies [string, string, boolean][]) {
    test(`should match snapshot with ${field} unit changed`, async ({
      page,
    }) => {
      await page.getByTestId(`select${field}`).click();
      await page.getByRole('option', { name: value, exact }).click();
      await waitForCalc(page);
      expect(
        await page.getByTestId('flywheel-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-unit-changed.yaml`,
      });
    });
  }

  for (const [field, value, exact] of [
    ['maxAchievableShooterRpm', 'rpm', false],
    ['derivedShooterMoi', 'kg*m2', false],
    ['kV', 'V*s/rotation', false],
    ['kA', 'V*s^2/rotation', false],
    ['spinupTime', 's', true],
    ['effectiveMoi', 'kg*m2', false],
  ] satisfies [string, string, boolean][]) {
    test(`should match snapshot with ${field} unit changed`, async ({
      page,
    }) => {
      await page.getByTestId(`select${field}`).click();
      await page.getByRole('option', { name: value, exact }).click();
      await waitForCalc(page);
      expect(
        await page.getByTestId('flywheel-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-changed.yaml`,
      });
    });
  }

  for (const [field, value] of [
    ['efficiency', '90'],
    ['ballInitialVelocity', '5'],
    ['ballInitialSpin', '100'],
  ]) {
    test(`should match snapshot with ${field} changed`, async ({ page }) => {
      await page.getByTestId(field).fill(value);
      await waitForCalc(page);
      expect(
        await page.getByTestId('flywheel-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-changed.yaml`,
      });
    });
  }

  test('should match snapshot with flywheelDiameter magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('flywheelDiameter').fill('6');
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'flywheelDiameter-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with flywheelDiameter unit changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('selectflywheelDiameter').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'flywheelDiameter-unit-changed.yaml',
    });
  });

  test('should match snapshot with flywheelWeight magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('flywheelWeight').fill('3');
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'flywheelWeight-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with flywheelWeight unit changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('selectflywheelWeight').click();
    await page.getByRole('option', { name: 'kg' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'flywheelWeight-unit-changed.yaml',
    });
  });

  test('should match snapshot with ratio magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('shooterTargetSpeed').fill('1000');
    await page.getByTestId('ratio').fill('2');

    await waitForCalc(page);

    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'ratio-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with flywheelToShooterRatio magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('flywheelToShooterRatio').fill('2');
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'flywheelToShooterRatio-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with flywheelToShooterRatio unit changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('flywheelToShooterRatio').fill('2');
    await page.getByTestId('selectflywheelToShooterRatio').click();
    await page.getByRole('option', { name: 'Step-up' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'flywheelToShooterRatio-unit-changed.yaml',
    });
  });

  test('should match snapshot with derivedFlywheelMoi unit changed', async ({
    page,
  }) => {
    await page.getByTestId('flywheelEnabled').click();
    await page.getByTestId('selectderivedFlywheelMoi').click();
    await page.getByRole('option', { name: 'kg*m2' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'derivedFlywheelMoi-changed.yaml',
    });
  });

  test('should match snapshot with compound mode selected', async ({
    page,
  }) => {
    await page.getByTestId('shooterMode').click();
    await page
      .getByRole('option', { name: 'Compound (Single + Dual)' })
      .click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'shooterMode-compound.yaml',
    });
  });

  test('should match snapshot with qVelocity magnitude changed', async ({
    page,
  }) => {
    await page.getByText('LQR Tuning').click();
    await page.waitForTimeout(300);
    await page.getByTestId('qVelocity').fill('100');
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'qVelocity-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with feedbackDt magnitude changed', async ({
    page,
  }) => {
    await page.getByText('LQR Tuning').click();
    await page.waitForTimeout(300);
    await page.getByTestId('feedbackDt').fill('40');
    await waitForCalc(page);
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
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
    expect(
      await page.getByTestId('flywheel-main').ariaSnapshot(),
    ).toMatchSnapshot({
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

    // Wait for the optimizer worker to finish — the Badge switches from "— configs"
    // to "N configs" (a number) once results arrive.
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

  test('recommends the same configuration regardless of the current ratio', async ({
    page,
  }) => {
    const recommendedRatio = async () => {
      await expect(
        page.locator('[data-slot="badge"]').filter({ hasText: /\d+ configs/ }),
      ).toBeVisible({ timeout: 30000 });
      return page
        .getByTestId('selected-config')
        .getByTestId('selected-config-ratio')
        .textContent();
    };

    const fromDefaultRatio = await recommendedRatio();

    const clampingRatio = encodeURIComponent(
      JSON.stringify({ magnitude: 4, ratioType: 'Reduction' }),
    );
    await page.goto(`/flywheel?ratio=${clampingRatio}`);
    await page.waitForLoadState('networkidle');

    expect(await recommendedRatio()).toBe(fromDefaultRatio);
  });
});
