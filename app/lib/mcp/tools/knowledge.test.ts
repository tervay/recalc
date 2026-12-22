import { createLoader } from 'nuqs';
import { describe, expect, it } from 'vitest';

import teamsJson from '~/genData/knowledge/teams.json';
import { KNOWLEDGE_QUERY_PARSERS } from '~/lib/knowledge/view';
import { ToolInputError } from '~/lib/mcp/tool';
import { knowledge, knowledgeInputSchema } from '~/lib/mcp/tools/knowledge';

const run = (input: unknown) => knowledge(knowledgeInputSchema.parse(input));

const newestYear = Math.max(...teamsJson.map((e) => e.year));

describe('knowledge tool', () => {
  it('keeps only entries with every requested tag, best normalized XP first', async () => {
    const result = await run({ year: 2022, tags: ['turret', 'hood'] });
    expect(result.entries.map((e) => e.team)).toEqual([254, 148, 2767]);
    expect(result.total).toBe(3);
  });

  it('ranks every season of a team on one scale when year is all', async () => {
    const result = await run({ year: 'all', team: '254' });
    expect(
      result.entries.filter((e) => e.team === 254).map((e) => e.year),
    ).toEqual([2022, 2026, 2023, 2024, 2025]);
  });

  it('defaults to the newest season, as the page does', async () => {
    const result = await run({});
    expect(result.total).toBe(
      teamsJson.filter((e) => e.year === newestYear).length,
    );
    expect(result.entries.every((e) => e.year === newestYear)).toBe(true);
  });

  it('caps the entries returned but reports the full match count', async () => {
    const result = await run({ year: 2025, limit: 5 });
    expect(result.entries).toHaveLength(5);
    expect(result.total).toBe(teamsJson.filter((e) => e.year === 2025).length);
  });

  it('returns only the links a team released, with its rating', async () => {
    const result = await run({ year: 2026, team: '254' });
    const entry = result.entries.find((e) => e.team === 254);
    expect(entry).toEqual({
      team: 254,
      year: 2026,
      rating: { rank: 2, normXp: 2202, percentile: 99.973 },
      tags: [],
      links: {
        binder:
          'https://media.team254.com/2026/12/c0cb3d22-2026-technical-binder.pdf',
        reveal:
          'https://www.chiefdelphi.com/t/team-254-presents-overload/516252',
        behindTheBumpers: 'https://youtu.be/TTjfNHw9jxM',
      },
    });
  });

  it('rejects a season with no entries and lists the ones that exist', async () => {
    const error = await run({ year: 2019 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ToolInputError);
    expect(String(error)).toContain(String(newestYear));
  });

  it('links to the knowledge page with the same filters', async () => {
    const { link } = await run({
      year: 2022,
      tags: ['turret', 'hood'],
      team: '2',
    });
    expect(new URL(link).pathname).toBe('/knowledge');
    expect(createLoader(KNOWLEDGE_QUERY_PARSERS)(link)).toEqual({
      year: '2022',
      tags: ['turret', 'hood'],
      team: '2',
    });
  });
});
