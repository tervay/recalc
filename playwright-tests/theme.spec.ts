import AxeBuilder from '@axe-core/playwright';
import { expect, test } from 'playwright-tests/helpers';

const ROUTES = [
  '/',
  '/about',
  '/arm',
  '/belts',
  '/chains',
  '/flywheel',
  '/gears',
  '/intake',
  '/linear',
  '/motors',
  '/knowledge',
  '/privacy',
  '/ratio',
  '/ratio-finder',
];

test.describe('Theme toggle', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('switches to dark mode from the navbar', async ({ page }) => {
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });

  test('remembers dark mode after a reload', async ({ page }) => {
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.reload();

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });

  test('switches back to light mode', async ({ page }) => {
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await page.getByRole('button', { name: 'Switch to light mode' }).click();

    await expect(page.locator('html')).toHaveClass(/\blight\b/);
  });

  test('tints the browser chrome with the dark navbar color', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();

    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#0b4f80',
    );
  });
});

test.describe('Theme before hydration', () => {
  test('applies a stored dark theme without any app JavaScript', async ({
    page,
  }) => {
    await page.route('**/*.js', (route) => route.abort());
    await page.addInitScript(() =>
      localStorage.setItem('vite-ui-theme', 'dark'),
    );
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });
});

for (const theme of ['light', 'dark']) {
  test.describe(`Contrast in ${theme} mode`, () => {
    for (const route of ROUTES) {
      test(`has no contrast violations on ${route}`, async ({ page }) => {
        await page.addInitScript(
          (stored) => localStorage.setItem('vite-ui-theme', stored),
          theme,
        );
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('html')).toHaveClass(theme);

        const results = await new AxeBuilder({ page })
          .withRules(['color-contrast'])
          .analyze();

        const failures = results.violations.flatMap((violation) =>
          violation.nodes.map(
            (node) => `${node.html}\n  ${node.any[0]?.message ?? ''}`,
          ),
        );

        expect(failures).toEqual([]);
      });
    }
  });
}
