import { expect, test } from '@playwright/test';

import { MCP_URL, TOOLS } from '~/lib/mcp/registry';

test.describe('MCP setup docs', () => {
  test('shows one-line setup commands for the MCP endpoint', async ({
    page,
  }) => {
    await page.goto('/mcp');
    await expect(
      page.getByText(`claude mcp add --transport http recalc ${MCP_URL}`),
    ).toBeVisible();
    await expect(
      page.getByText(`codex mcp add recalc --url ${MCP_URL}`),
    ).toBeVisible();
  });

  test('lists every tool the server offers', async ({ page }) => {
    await page.goto('/mcp');
    for (const tool of TOOLS) {
      await expect(page.getByText(tool.name, { exact: true })).toBeVisible();
    }
  });

  test('shows every example prompt for each tool', async ({ page }) => {
    await page.goto('/mcp');
    for (const tool of TOOLS) {
      const item = page.getByRole('listitem').filter({
        has: page.getByText(tool.name, { exact: true }),
      });
      for (const example of tool.examples) {
        await expect(item.getByText(example)).toBeVisible();
      }
    }
  });

  test('is linked from the home page and the sidebar', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('main')
      .getByRole('link', { name: 'AI Agents' })
      .click();
    await expect(page).toHaveURL(/\/mcp$/);

    await page.goto('/about');
    // The sidebar starts closed.
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await page
      .locator('[data-sidebar="sidebar"]')
      .getByRole('link', { name: 'AI Agents' })
      .click();
    await expect(page).toHaveURL(/\/mcp$/);
  });

  test('copies a setup command', async ({ page }) => {
    await page.goto('/mcp');
    await page
      .getByRole('button', { name: 'Copy Claude Code command' })
      .click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `claude mcp add --transport http recalc ${MCP_URL}`,
    );
  });
});
