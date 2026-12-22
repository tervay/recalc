import { describe, expect, it } from 'vitest';

import type { KnowledgeEntry } from '~/lib/knowledge/schema';
import { filterEntries, knowledgeYears } from '~/lib/knowledge/view';

function entry(
  team: number,
  year: number,
  normXp: number | null,
  tags: KnowledgeEntry['tags'] = [],
): KnowledgeEntry {
  return {
    team,
    year,
    code: 'https://example.com/code',
    tags,
    // Raw xp runs opposite to normXp so a sort on the wrong field shows up.
    rating:
      normXp === null
        ? null
        : { xp: 1000 - normXp, normXp, rank: 1, percentile: 50 },
  };
}

const ENTRIES: KnowledgeEntry[] = [
  entry(111, 2025, 40, ['spindexer']),
  entry(254, 2025, 80, ['two-stage-elevator', 'spindexer']),
  entry(999, 2025, null, ['spindexer']),
  entry(6328, 2025, 60, ['two-stage-elevator']),
  entry(254, 2024, 75, ['wrist']),
];

const teams = (entries: KnowledgeEntry[]) => entries.map((e) => e.team);

describe('knowledgeYears', () => {
  it('lists each year once, newest first', () => {
    expect(knowledgeYears(ENTRIES)).toEqual([2025, 2024]);
  });
});

describe('filterEntries', () => {
  it('keeps one year, sorted by normalized XP descending, unrated last', () => {
    expect(
      teams(filterEntries(ENTRIES, { year: 2025, tags: [], team: '' })),
    ).toEqual([254, 6328, 111, 999]);
  });

  it('requires every selected tag', () => {
    expect(
      teams(
        filterEntries(ENTRIES, {
          year: 2025,
          tags: ['two-stage-elevator', 'spindexer'],
          team: '',
        }),
      ),
    ).toEqual([254]);
  });

  it('matches team numbers by prefix', () => {
    expect(
      teams(filterEntries(ENTRIES, { year: 2025, tags: [], team: '63' })),
    ).toEqual([6328]);
  });

  it('ignores surrounding whitespace in the team search', () => {
    expect(
      teams(filterEntries(ENTRIES, { year: 2025, tags: [], team: ' 254 ' })),
    ).toEqual([254]);
  });

  it("ranks every season together by normalized XP for 'all'", () => {
    expect(
      filterEntries(ENTRIES, { year: 'all', tags: [], team: '' }).map(
        (e) => `${e.team}-${e.year}`,
      ),
    ).toEqual(['254-2025', '254-2024', '6328-2025', '111-2025', '999-2025']);
  });

  it("applies tag and team filters across seasons for 'all'", () => {
    expect(
      filterEntries(ENTRIES, { year: 'all', tags: [], team: '254' }).map(
        (e) => `${e.team}-${e.year}`,
      ),
    ).toEqual(['254-2025', '254-2024']);
  });

  it('breaks rounded normalized XP ties by raw XP within a season', () => {
    // From 2026 data: 5687 is Match13 rank 6, 2056 is rank 7, both 2170.
    const tied = [entry(2056, 2026, 2170), entry(5687, 2026, 2170)];
    tied[0].rating = { xp: 288.0677, normXp: 2170, rank: 7, percentile: 99.8 };
    tied[1].rating = { xp: 288.1077, normXp: 2170, rank: 6, percentile: 99.9 };
    expect(
      teams(filterEntries(tied, { year: 2026, tags: [], team: '' })),
    ).toEqual([5687, 2056]);
  });

  it('breaks normalized XP ties by team number', () => {
    const tied = [entry(300, 2025, 50), entry(200, 2025, 50)];
    expect(
      teams(filterEntries(tied, { year: 2025, tags: [], team: '' })),
    ).toEqual([200, 300]);
  });
});
