import { readFileSync } from 'fs';

import { expect, type Page, test } from '@playwright/test';

import { KnowledgeFileSchema } from '~/lib/knowledge/schema';
import { ALL_KNOWLEDGE_TAGS } from '~/lib/knowledge/tags';
import { filterEntries, knowledgeYears } from '~/lib/knowledge/view';

// Expectations come from the checked-in data, so adding entries to
// knowledge/teams.yaml does not break these tests.
const ENTRIES = KnowledgeFileSchema.parse(
  JSON.parse(readFileSync('app/genData/knowledge/teams.json', 'utf-8')),
);
const YEARS = knowledgeYears(ENTRIES);

function rowTeams(page: Page) {
  return page
    .getByTestId('knowledge-table')
    .locator('tbody tr[data-team]')
    .evaluateAll((rows) =>
      rows.map((r) => Number(r.getAttribute('data-team'))),
    );
}

function rowTeamYears(page: Page) {
  return page
    .getByTestId('knowledge-table')
    .locator('tbody tr[data-team]')
    .evaluateAll((rows) =>
      rows.map(
        (r) => `${r.getAttribute('data-team')}-${r.getAttribute('data-year')}`,
      ),
    );
}

test.describe('Knowledge', () => {
  test('All ranks every season together and survives reload', async ({
    page,
  }) => {
    await page.goto('/knowledge');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(page).toHaveURL(/year=all/);
    await expect(
      page.getByRole('columnheader', { name: 'Year' }),
    ).toBeVisible();

    const expected = filterEntries(ENTRIES, {
      year: 'all',
      tags: [],
      team: '',
    }).map((e) => `${e.team}-${e.year}`);
    expect(expected.length).toBe(ENTRIES.length);
    await expect.poll(() => rowTeamYears(page)).toEqual(expected);

    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(
      page.getByRole('button', { name: 'All', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(await rowTeamYears(page)).toEqual(expected);
  });

  test('has entries in at least two seasons', () => {
    expect(YEARS.length).toBeGreaterThanOrEqual(2);
  });

  test('defaults to the newest season, ranked by normalized XP', async ({
    page,
  }) => {
    await page.goto('/knowledge');
    await page.waitForLoadState('networkidle');

    await expect(
      page.getByRole('button', { name: String(YEARS[0]) }),
    ).toHaveAttribute('aria-pressed', 'true');

    const expected = filterEntries(ENTRIES, {
      year: YEARS[0],
      tags: [],
      team: '',
    }).map((e) => e.team);
    expect(await rowTeams(page)).toEqual(expected);
  });

  test('switching season shows that season and its links', async ({ page }) => {
    await page.goto('/knowledge');
    await page.waitForLoadState('networkidle');

    const year = YEARS[1];
    await page.getByRole('button', { name: String(year) }).click();
    await expect(page).toHaveURL(new RegExp(`year=${year}`));

    const expected = filterEntries(ENTRIES, { year, tags: [], team: '' });
    await expect
      .poll(() => rowTeams(page))
      .toEqual(expected.map((e) => e.team));

    const first = expected[0];
    if (first.code !== undefined) {
      await expect(
        page.getByRole('link', { name: `${first.team} ${first.year} Code` }),
      ).toHaveAttribute('href', first.code);
    }
  });

  test('links an entry to all its discussion threads', async ({ page }) => {
    const withDiscussion =
      ENTRIES.find((e) => (e.discussion?.length ?? 0) > 1) ??
      ENTRIES.find((e) => (e.discussion?.length ?? 0) > 0);
    expect(withDiscussion, 'no entry has a discussion link').toBeDefined();
    if (withDiscussion?.discussion === undefined) return;

    await page.goto(`/knowledge?year=${withDiscussion.year}`);
    await page.waitForLoadState('networkidle');

    for (const [index, href] of withDiscussion.discussion.entries()) {
      const label =
        withDiscussion.discussion.length === 1
          ? 'Discussion'
          : `Discussion ${index + 1}`;
      await expect(
        page.getByRole('link', {
          name: `${withDiscussion.team} ${withDiscussion.year} ${label}`,
        }),
      ).toHaveAttribute('href', href);
    }
  });

  test('team search narrows the table and survives reload', async ({
    page,
  }) => {
    const target = filterEntries(ENTRIES, {
      year: YEARS[0],
      tags: [],
      team: '',
    })[0];

    await page.goto('/knowledge');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Team').fill(String(target.team));

    await expect.poll(() => rowTeams(page)).toEqual([target.team]);

    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.getByLabel('Team')).toHaveValue(String(target.team));
    expect(await rowTeams(page)).toEqual([target.team]);
  });

  test('fits a phone screen without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/knowledge');
    await page.waitForLoadState('networkidle');

    const overflow = await page.evaluate(() => {
      const table = document.querySelector('[data-testid="knowledge-table"]');
      const scroller = table?.parentElement;
      return {
        page: document.documentElement.scrollWidth - window.innerWidth,
        table: scroller ? scroller.scrollWidth - scroller.clientWidth : -1,
      };
    });
    expect(overflow).toEqual({ page: 0, table: 0 });
  });

  test('a tag filter with no matches shows the empty state', async ({
    page,
  }) => {
    // Pick a tag no entry in the newest season has, so the result is empty
    // regardless of how the data grows.
    const used = new Set(
      ENTRIES.filter((e) => e.year === YEARS[0]).flatMap((e) => e.tags),
    );
    const unusedTag = ALL_KNOWLEDGE_TAGS.find((t) => !used.has(t));
    expect(unusedTag, 'every tag is used in the newest season').toBeDefined();

    await page.goto(`/knowledge?tags=${unusedTag}`);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('No teams match these filters.')).toBeVisible();
  });
});
