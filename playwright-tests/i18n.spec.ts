import { type Page } from '@playwright/test';
import { expect, test } from 'playwright-tests/helpers';

/**
 * Runtime language switching.
 *
 * English is the default UI language and the language every page is
 * prerendered in; the community Simplified Chinese catalog is opt-in. Every
 * test opens a fresh browser context, so neither the `recalc-locale` cookie nor
 * a `?lng=` override can leak in from a previous test: the page under test
 * always starts in English.
 *
 * See app/i18n/README.md for the architecture: the prerendered HTML is always
 * the default locale, the browser applies a stored/`?lng=` preference after
 * hydration, and the navbar toggle persists the choice in a cookie while
 * mirroring it in the `lng` query parameter so a copied address opens in the
 * same language.
 */

/**
 * Clicks the navbar language toggle until the `<html lang>` attribute reports
 * the requested locale.
 *
 * The toggle only does something after the SPA has hydrated, so a click issued
 * immediately after `networkidle` can be swallowed. `toPass` retries the click
 * instead of sleeping on an arbitrary timeout, and it is idempotent: once the
 * document already reports the wanted locale no further click is issued.
 */
async function switchLanguage(
  page: Page,
  buttonName: string,
  expectedLang: 'en' | 'zh-CN',
): Promise<void> {
  await expect(async () => {
    const html = page.locator('html');
    if ((await html.getAttribute('lang')) !== expectedLang) {
      await page
        .getByRole('button', { name: buttonName })
        .click({ timeout: 2000 });
    }
    await expect(html).toHaveAttribute('lang', expectedLang, {
      timeout: 1000,
    });
  }).toPass({ timeout: 15000 });
}

test.describe('Interface language', () => {
  test('opens in English by default', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page.getByRole('link', { name: 'Belt Calculator' }).first(),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Robotics Design Calculator/);
    await expect(page.getByText('同步带计算器')).toHaveCount(0);
  });

  test('the navbar toggle switches the interface to Chinese', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await switchLanguage(page, 'Switch to Chinese', 'zh-CN');

    expect(await page.evaluate(() => document.documentElement.lang)).toBe(
      'zh-CN',
    );
    await expect(
      page.getByRole('link', { name: '同步带计算器' }).first(),
    ).toBeVisible();
    await expect(page.getByText('Belt Calculator')).toHaveCount(0);
    await expect(page).toHaveTitle(/机器人设计计算器/);
    await expect(page).toHaveURL(/\?lng=zh-CN$/);
  });

  test('switching back to English drops the lng parameter', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await switchLanguage(page, 'Switch to Chinese', 'zh-CN');
    await expect(page).toHaveURL(/\?lng=zh-CN$/);

    await switchLanguage(page, '切换到英文', 'en');

    expect(new URL(page.url()).searchParams.has('lng')).toBe(false);
    await expect(
      page.getByRole('link', { name: 'Belt Calculator' }).first(),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Robotics Design Calculator/);
  });

  test('?lng=zh-CN opens Chinese, including calculator pages', async ({
    page,
  }) => {
    await page.goto('/?lng=zh-CN');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(
      page.getByRole('link', { name: '同步带计算器' }).first(),
    ).toBeVisible();

    await page.goto('/belts?lng=zh-CN');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page).toHaveTitle(/同步带计算器/);
    await expect(page.getByText('从 Onshape 导入')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Import from Onshape' }),
    ).toHaveCount(0);
  });
});
