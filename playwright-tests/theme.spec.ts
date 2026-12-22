import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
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

async function chooseTheme(page: Page, name: string) {
  await page.getByRole('button', { name: 'Change theme' }).click();
  await page.getByRole('menuitemradio', { name }).click();
  // Wait out the close animation so the next open starts from a settled menu.
  await expect(page.getByRole('menu')).toBeHidden();
}

test.describe('Theme menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('switches to dark mode from the navbar', async ({ page }) => {
    await chooseTheme(page, 'Dark');

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });

  test('remembers dark mode after a reload', async ({ page }) => {
    await chooseTheme(page, 'Dark');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.reload();

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });

  test('switches back to light mode', async ({ page }) => {
    await chooseTheme(page, 'Dark');
    await chooseTheme(page, 'Light');

    await expect(page.locator('html')).toHaveClass(/\blight\b/);
  });

  test('tints the browser chrome with the dark navbar color', async ({
    page,
  }) => {
    await chooseTheme(page, 'Dark');

    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#0b4f80',
    );
  });

  test('shows the starfield in starry mode', async ({ page }) => {
    await expect(page.getByTestId('starfield')).toBeHidden();
    await chooseTheme(page, 'Starry');

    await expect(page.locator('html')).toHaveClass('dark starry');
    await expect(page.getByTestId('starfield')).toBeVisible();
  });

  test('remembers starry mode after a reload', async ({ page }) => {
    await chooseTheme(page, 'Starry');
    await page.reload();

    await expect(page.locator('html')).toHaveClass('dark starry');
    await expect(page.getByTestId('starfield')).toBeVisible();
  });

  test('hides the starfield after leaving starry mode', async ({ page }) => {
    await chooseTheme(page, 'Starry');
    await chooseTheme(page, 'Dark');

    await expect(page.getByTestId('starfield')).toBeHidden();
  });

  test('remembers catppuccin mode after a reload', async ({ page }) => {
    await chooseTheme(page, 'Catppuccin');
    await expect(page.locator('html')).toHaveClass('dark catppuccin');
    await page.reload();

    await expect(page.locator('html')).toHaveClass('dark catppuccin');
    await expect(page.getByTestId('starfield')).toBeHidden();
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

const THEME_CLASSES = {
  light: 'light',
  dark: 'dark',
  starry: 'dark starry',
  catppuccin: 'dark catppuccin',
};

for (const [theme, classes] of Object.entries(THEME_CLASSES)) {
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
        await expect(page.locator('html')).toHaveClass(classes);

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
