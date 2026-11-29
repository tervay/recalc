import { type Page, expect, test } from '@playwright/test';
import { waitForChartSettled } from 'playwright-tests/helpers';

async function waitForCalc(page: Page) {
  await page.waitForTimeout(150);
  await expect(page.getByTestId('linear-main')).toHaveAttribute(
    'data-calculating',
    'false',
    { timeout: 30000 },
  );
  await waitForChartSettled(page, 'linear-main');
}

test.describe('Linear Mechanism Calculator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/linear');
    await page.waitForLoadState('networkidle');
  });

  test('should match snapshot with motor magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('motor').fill('2');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'motor-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with motor unit changed', async ({ page }) => {
    await page.getByTestId('selectmotor').click();
    await page.getByRole('option', { name: 'NEO', exact: true }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'motor-unit-changed.yaml',
    });
  });

  test('should match snapshot with ratio magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('ratio').fill('5');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'ratio-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with ratio unit changed', async ({ page }) => {
    await page.getByTestId('selectratio').click();
    await page.getByRole('option', { name: 'Step-up' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'ratio-unit-changed.yaml',
    });
  });

  test('should match snapshot with travelDistance magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('travelDistance').fill('10');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'travelDistance-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with travelDistance unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selecttravelDistance').click();
    await page.getByRole('option', { name: 'ft' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'travelDistance-unit-changed.yaml',
    });
  });

  test('should match snapshot with spoolDiameter magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('spoolDiameter').fill('2');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'spoolDiameter-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with spoolDiameter unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectspoolDiameter').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'spoolDiameter-unit-changed.yaml',
    });
  });

  test('should match snapshot with an HTD spool of 22 teeth', async ({
    page,
  }) => {
    await page.getByTestId('spoolType').click();
    await page.getByRole('option', { name: 'HTD (5mm)' }).click();
    await page.getByTestId('spoolTeeth').fill('22');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'spoolType-htd-22.yaml',
    });
  });

  test('shows the pitch diameter of a 22 tooth HTD pulley', async ({
    page,
  }) => {
    await page.getByTestId('spoolType').click();
    await page.getByRole('option', { name: 'HTD (5mm)' }).click();
    await page.getByTestId('spoolTeeth').fill('22');
    await expect(page.getByTestId('spoolPitchDiameter')).toHaveValue('1.379');
  });

  test('shows the pitch diameter of an 18 tooth #35 sprocket', async ({
    page,
  }) => {
    await page.getByTestId('spoolType').click();
    await page.getByRole('option', { name: '#35 Chain' }).click();
    await page.getByTestId('spoolTeeth').fill('18');
    await expect(page.getByTestId('spoolPitchDiameter')).toHaveValue('2.160');
  });

  test('should match snapshot with load magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('load').fill('50');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'load-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with load unit changed', async ({ page }) => {
    await page.getByTestId('selectload').click();
    await page.getByRole('option', { name: 'kg' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'load-unit-changed.yaml',
    });
  });

  test('should match snapshot with statorLimit magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('statorLimit').fill('80');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'statorLimit-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with statorLimit unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectstatorLimit').click();
    await page.getByRole('option', { name: 'A' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'statorLimit-unit-changed.yaml',
    });
  });

  test('should match snapshot with supplyLimit magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('supplyLimit').fill('30');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'supplyLimit-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with supplyLimit unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectsupplyLimit').click();
    await page.getByRole('option', { name: 'A' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'supplyLimit-unit-changed.yaml',
    });
  });

  test('should match snapshot with supplyVoltage magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('supplyVoltage').fill('10');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'supplyVoltage-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with supplyVoltage unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectsupplyVoltage').click();
    await page.getByRole('option', { name: 'V' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'supplyVoltage-unit-changed.yaml',
    });
  });

  test('should match snapshot with angle magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('angle').fill('45');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'angle-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with angle unit changed', async ({ page }) => {
    await page.getByTestId('selectangle').click();
    await page.getByRole('option', { name: 'rad' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'angle-unit-changed.yaml',
    });
  });

  test('should match snapshot with batteryResistance magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('batteryResistance').fill('0.025');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'batteryResistance-magnitude-changed.yaml',
    });
  });

  test('should match snapshot with batteryResistance unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectbatteryResistance').click();
    await page.getByRole('option', { name: 'Ohm' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'batteryResistance-unit-changed.yaml',
    });
  });

  test('should match snapshot with efficiency changed', async ({ page }) => {
    await page.getByTestId('efficiency').fill('90');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'efficiency-changed.yaml',
    });
  });

  test('should match snapshot with cascade toggled', async ({ page }) => {
    await page.getByTestId('cascade').click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'cascade-toggled.yaml',
    });
  });

  test('should match snapshot with kV unit changed', async ({ page }) => {
    await page.getByTestId('selectkV').click();
    await page.getByRole('option', { name: 'V*s/in' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'kV-changed.yaml',
    });
  });

  test('should match snapshot with kA unit changed', async ({ page }) => {
    await page.getByTestId('selectkA').click();
    await page.getByRole('option', { name: 'V*s^2/in' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'kA-changed.yaml',
    });
  });

  test('should match snapshot with kG unit changed', async ({ page }) => {
    await page.getByTestId('selectkG').click();
    await page.getByRole('option', { name: 'V' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'kG-changed.yaml',
    });
  });

  test('should match snapshot with stallLoad unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectstallLoad').click();
    await page.getByRole('option', { name: 'kg' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'stallLoad-changed.yaml',
    });
  });

  test('should match snapshot with timeToGoal unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selecttimeToGoal').click();
    await page.getByRole('option', { name: 'min' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'timeToGoal-changed.yaml',
    });
  });

  test('should match snapshot with kV expressed in motor rotations', async ({
    page,
  }) => {
    await page.getByTestId('selectkV').click();
    await page.getByRole('option', { name: 'V*s/rotation' }).click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'kV-motor-rotations.yaml',
    });
  });

  for (const gain of ['kA', 'kV', 'feedbackKP', 'feedbackKD']) {
    test(`explains that ${gain} rotation units are motor rotations`, async ({
      page,
    }) => {
      await page.getByTestId(gain).hover();
      await expect(
        page.getByText(
          'Rotation units are per motor shaft rotation, not per spool rotation.',
        ),
      ).toBeVisible();
    });
  }

  test('should match snapshot with a custom max velocity in motor rotations per second', async ({
    page,
  }) => {
    await page.getByTestId('enableCustomMaxVelocity').click();
    await page.getByTestId('selectmaxVelocity').click();
    await page.getByRole('option', { name: 'rotation/s', exact: true }).click();
    await page.getByTestId('maxVelocity').fill('40');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'maxVelocity-motor-rotations.yaml',
    });
  });

  test('warns when custom max velocity exceeds the achievable limit', async ({
    page,
  }) => {
    await page.getByTestId('enableCustomMaxVelocity').click();
    await page.getByTestId('selectmaxVelocity').click();
    await page.getByRole('option', { name: 'rotation/s', exact: true }).click();
    const input = page.getByTestId('maxVelocity');
    await input.fill('1000000');

    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await page.getByTestId('maxVelocityWarning').hover();
    await expect(
      page.getByText(
        /This custom maximum velocity is higher than the system can achieve with the current motor, gearing, load, and limits\. Current achievable limit: \d+\.\d+ rotation\/s\./,
      ),
    ).toBeVisible();
  });

  test('warns when custom max acceleration exceeds the achievable limit', async ({
    page,
  }) => {
    await page.getByTestId('enableCustomMaxAcceleration').click();
    const input = page.getByTestId('maxAcceleration');
    await input.fill('1000000');

    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await page.getByTestId('maxAccelerationWarning').hover();
    await expect(
      page.getByText(
        /This custom maximum acceleration is higher than the system can achieve with the current motor, gearing, load, and limits\. Current achievable limit: \d+\.\d+ m\/s(?:\^?2)\./,
      ),
    ).toBeVisible();
  });

  test('should match snapshot with feedbackDt magnitude changed', async ({
    page,
  }) => {
    await page.getByText('LQR Tuning').click();
    await page.waitForTimeout(300);
    await page.getByTestId('feedbackDt').fill('40');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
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
    await page.getByTestId('feedbackDt').fill('0.02');
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'feedbackDt-unit-changed.yaml',
    });
  });
});

test.describe('Linear spool type from URL', () => {
  test('restores the tooth count of an RT25 spool', async ({ page }) => {
    await page.goto('/linear?spoolType=RT25&spoolTeeth=24');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('spoolTeeth')).toHaveValue('24');
  });

  test('restores the pitch diameter of an RT25 spool', async ({ page }) => {
    await page.goto('/linear?spoolType=RT25&spoolTeeth=24');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('spoolPitchDiameter')).toHaveValue('1.910');
  });

  test('falls back to a custom diameter for an unknown spool type', async ({
    page,
  }) => {
    await page.goto('/linear?spoolType=bogus');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('spoolDiameter')).toBeVisible();
  });
});

test.describe('Linear cascade rigging', () => {
  const doubledSpoolUrl = `/linear?spoolDiameter=${encodeURIComponent(
    JSON.stringify({ s: 2, u: 'in' }),
  )}`;

  async function outputText(page: Page, url: string, testId: string) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await waitForCalc(page);
    return page.getByTestId(testId).textContent();
  }

  async function rotorKA(page: Page, url: string) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await waitForCalc(page);
    await page.getByTestId('selectkA').click();
    await page.getByRole('option', { name: 'V*s^2/rotation' }).click();
    return page.getByTestId('kA').textContent();
  }

  test('reports the rotor kA of a single-stage elevator with twice the spool diameter', async ({
    page,
  }) => {
    const expected = await rotorKA(page, doubledSpoolUrl);
    expect(await rotorKA(page, '/linear?cascade=true')).toBe(expected);
  });

  for (const testId of ['kV', 'stallLoad', 'timeToGoal']) {
    test(`reports the ${testId} of a single-stage elevator with twice the spool diameter`, async ({
      page,
    }) => {
      const expected = await outputText(page, doubledSpoolUrl, testId);
      expect(await outputText(page, '/linear?cascade=true', testId)).toBe(
        expected,
      );
    });
  }

  test('explains that only two-stage cascades are modeled', async ({
    page,
  }) => {
    await page.goto('/linear');
    await page.waitForLoadState('networkidle');
    await page.getByText('Cascade', { exact: true }).hover();
    await expect(page.getByText(/two-stage cascade/)).toBeVisible();
  });
});

test.describe('Linear stall load on an incline', () => {
  const angleUrl = (degrees: number) =>
    `/linear?angle=${encodeURIComponent(JSON.stringify({ s: degrees, u: 'deg' }))}`;

  async function stallLoadPounds(page: Page, degrees: number) {
    await page.goto(angleUrl(degrees));
    await page.waitForLoadState('networkidle');
    await waitForCalc(page);
    return Number(await page.getByTestId('stallLoad').textContent());
  }

  test('holds twice the vertical stall load on a 30 degree incline', async ({
    page,
  }) => {
    const vertical = await stallLoadPounds(page, 90);
    expect(await stallLoadPounds(page, 30)).toBeCloseTo(2 * vertical, 1);
  });

  test('hides the stall load for a horizontal mechanism', async ({ page }) => {
    await page.goto(angleUrl(0));
    await page.waitForLoadState('networkidle');
    await waitForCalc(page);
    await expect(page.getByTestId('stallLoad')).toHaveCount(0);
  });
});

test.describe('Linear custom velocity limit', () => {
  const param = (value: unknown) => encodeURIComponent(JSON.stringify(value));
  const supplyLimitedUrl = (maxVelocityMPS: number) =>
    [
      '/linear?ratio=',
      param({ magnitude: 3, ratioType: 'Reduction' }),
      '&load=',
      param({ s: 10, u: 'lb' }),
      '&spoolDiameter=',
      param({ s: 1.5, u: 'in' }),
      '&supplyLimit=',
      param({ s: 20, u: 'A' }),
      '&efficiency=90&enableCustomMaxVelocity=true&maxVelocity=',
      param({ s: maxVelocityMPS, u: 'm/s' }),
    ].join('');

  test('accepts a custom velocity above the profile cruise but below the top speed', async ({
    page,
  }) => {
    await page.goto(supplyLimitedUrl(3));
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('maxVelocity')).not.toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  test('rejects a custom velocity above the top speed', async ({ page }) => {
    await page.goto(supplyLimitedUrl(4));
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('maxVelocity')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
