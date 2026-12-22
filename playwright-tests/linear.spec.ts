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

  for (const [field, value] of [
    ['motor', '2'],
    ['ratio', '5'],
    ['travelDistance', '10'],
    ['spoolDiameter', '2'],
    ['load', '50'],
    ['statorLimit', '80'],
    ['supplyLimit', '30'],
    ['supplyVoltage', '10'],
    ['angle', '45'],
    ['batteryResistance', '0.025'],
  ]) {
    test(`should match snapshot with ${field} magnitude changed`, async ({
      page,
    }) => {
      await page.getByTestId(field).fill(value);
      await waitForCalc(page);
      expect(
        await page.getByTestId('linear-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-magnitude-changed.yaml`,
      });
    });
  }

  for (const [field, value, exact] of [
    ['motor', 'NEO', true],
    ['ratio', 'Step-up', false],
    ['travelDistance', 'ft', false],
    ['spoolDiameter', 'cm', false],
    ['load', 'kg', false],
    ['statorLimit', 'A', false],
    ['supplyLimit', 'A', false],
    ['supplyVoltage', 'V', false],
    ['angle', 'rad', false],
    ['batteryResistance', 'Ohm', false],
  ] satisfies [string, string, boolean][]) {
    test(`should match snapshot with ${field} unit changed`, async ({
      page,
    }) => {
      await page.getByTestId(`select${field}`).click();
      await page.getByRole('option', { name: value, exact }).click();
      await waitForCalc(page);
      expect(
        await page.getByTestId('linear-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-unit-changed.yaml`,
      });
    });
  }

  for (const [field, value, exact] of [
    ['kV', 'V*s/in', false],
    ['kA', 'V*s^2/in', false],
    ['kG', 'V', false],
    ['stallLoad', 'kg', false],
    ['timeToGoal', 'min', false],
  ] satisfies [string, string, boolean][]) {
    test(`should match snapshot with ${field} unit changed`, async ({
      page,
    }) => {
      await page.getByTestId(`select${field}`).click();
      await page.getByRole('option', { name: value, exact }).click();
      await waitForCalc(page);
      expect(
        await page.getByTestId('linear-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-changed.yaml`,
      });
    });
  }

  for (const [field, value] of [['efficiency', '90']]) {
    test(`should match snapshot with ${field} changed`, async ({ page }) => {
      await page.getByTestId(field).fill(value);
      await waitForCalc(page);
      expect(
        await page.getByTestId('linear-main').ariaSnapshot(),
      ).toMatchSnapshot({
        name: `${field}-changed.yaml`,
      });
    });
  }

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

  test('should match snapshot with cascade toggled', async ({ page }) => {
    await page.getByTestId('cascade').click();
    await waitForCalc(page);
    expect(
      await page.getByTestId('linear-main').ariaSnapshot(),
    ).toMatchSnapshot({
      name: 'cascade-toggled.yaml',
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
