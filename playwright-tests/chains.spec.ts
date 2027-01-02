import { expect, test, waitForStock } from 'playwright-tests/helpers';

test.describe('Chain Calculator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/chains');
    await page.waitForLoadState('networkidle');
  });

  test('should match snapshot with desiredCenter magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('desiredCenter').fill('10');
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'desiredCenter-magnitude-changed.yaml',
      },
    );
  });

  test('should match snapshot with desiredCenter unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectdesiredCenter').click();
    await page.getByRole('option', { name: 'ft' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'desiredCenter-unit-changed.yaml',
      },
    );
  });

  test('should match snapshot with extraCenter magnitude changed', async ({
    page,
  }) => {
    await page.getByTestId('extraCenter').fill('1');
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'extraCenter-magnitude-changed.yaml',
      },
    );
  });

  test('should match snapshot with extraCenter unit changed', async ({
    page,
  }) => {
    await page.getByTestId('extraCenter').fill('1');
    await page.getByTestId('selectextraCenter').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'extraCenter-unit-changed.yaml',
      },
    );
  });

  test('should match snapshot with chain changed', async ({ page }) => {
    await page.getByRole('button', { name: '#35' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'chain-unit-changed.yaml',
      },
    );
  });

  test('should match snapshot with p1Teeth changed', async ({ page }) => {
    await page.getByTestId('p1Teeth').fill('30');
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'p1Teeth-changed.yaml',
      },
    );
  });

  test('should match snapshot with p2Teeth changed', async ({ page }) => {
    await page.getByTestId('p2Teeth').fill('60');
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'p2Teeth-changed.yaml',
      },
    );
  });

  test('should match snapshot with p1PitchDiameter unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectp1PitchDiameter').click();
    await page.getByRole('option', { name: 'mm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'p1PitchDiameter-changed.yaml',
      },
    );
  });

  test('should match snapshot with p2PitchDiameter unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectp2PitchDiameter').click();
    await page.getByRole('option', { name: 'mm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'p2PitchDiameter-changed.yaml',
      },
    );
  });

  test('should match snapshot with smallerDistance unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectsmallerDistance').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'smallerDistance-changed.yaml',
      },
    );
  });

  test('should match snapshot with largerDistance unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectlargerDistance').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'largerDistance-changed.yaml',
      },
    );
  });

  test('should match snapshot with smallerDiffFromTarget unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectsmallerDiffFromTarget').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'smallerDiffFromTarget-unit-changed.yaml',
      },
    );
  });

  test('should match snapshot with largerDiffFromTarget unit changed', async ({
    page,
  }) => {
    await page.getByTestId('selectlargerDiffFromTarget').click();
    await page.getByRole('option', { name: 'cm' }).click();
    await page.waitForTimeout(100);
    await waitForStock(page);
    expect(await page.getByTestId('entrypoint').ariaSnapshot()).toMatchSnapshot(
      {
        name: 'largerDiffFromTarget-unit-changed.yaml',
      },
    );
  });
});

test.describe('Chain Calculator overlapping smaller chain', () => {
  test.beforeEach(async ({ page }) => {
    const params = new URLSearchParams({
      pitch: JSON.stringify({ s: 0.25, u: 'in' }),
      p1Teeth: '16',
      p2Teeth: '16',
      desiredCenter: JSON.stringify({ s: 1.3, u: 'in' }),
    });
    await page.goto(`/chains?${params.toString()}`);
    await page.waitForLoadState('networkidle');
  });

  test('offers no smaller chain', async ({ page }) => {
    await expect(page.getByTestId('smallerNoFit')).toContainText('too short');
  });

  test('suggests the larger chain', async ({ page }) => {
    await expect(
      page.locator('[data-slot="card-title"]', { hasText: 'Larger Chain' }),
    ).toContainText('Suggested');
  });
});
