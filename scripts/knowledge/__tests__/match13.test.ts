import { fetchYearRatings } from 'scripts/knowledge/match13';
import { describe, expect, it, vi } from 'vitest';

function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

function row(teamNumber: number, xp: number, rank: number, percentile: number) {
  return {
    teamNumber,
    year: 2025,
    xp,
    xpFast: null,
    xpSlow: null,
    normXp: xp + 2000,
    xVar: 0,
    xAuto: null,
    xTele: null,
    xEnd: null,
    xRp1: null,
    xRp2: null,
    xRp3: null,
    rank,
    percentile,
    epa: null,
    opr: null,
    dpr: null,
  };
}

function page(
  pageNumber: number,
  nextPage: number | null,
  teams: ReturnType<typeof row>[],
) {
  return new Response(
    JSON.stringify({
      year: 2025,
      page: pageNumber,
      limit: 1000,
      total: 3,
      nextPage,
      teams,
    }),
    { status: 200 },
  );
}

describe('fetchYearRatings', () => {
  it('follows nextPage and keeps only the requested teams', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page(1, 2, [row(254, 80.5, 1, 99.9)]))
      .mockResolvedValueOnce(
        page(2, null, [row(1678, 70, 2, 99.8), row(6328, 60.25, 3, 99.7)]),
      );

    const ratings = await fetchYearRatings({
      year: 2025,
      teams: new Set([254, 6328]),
      authKey: 'm13_test',
      fetchFn,
    });

    expect(ratings).toEqual(
      new Map([
        [254, { xp: 80.5, normXp: 2080.5, rank: 1, percentile: 99.9 }],
        [6328, { xp: 60.25, normXp: 2060.25, rank: 3, percentile: 99.7 }],
      ]),
    );

    expect(fetchFn).toHaveBeenCalledTimes(2);
    const [firstUrl, firstInit] = fetchFn.mock.calls[0];
    expect(urlOf(firstUrl)).toBe(
      'https://actions.match13.com/v1/years/2025/teams?scope=season&limit=1000&page=1',
    );
    expect(new Headers(firstInit?.headers).get('Authorization')).toBe(
      'Bearer m13_test',
    );
    expect(urlOf(fetchFn.mock.calls[1][0])).toContain('page=2');
  });

  it('stops early once every requested team is found', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page(1, 2, [row(254, 80.5, 1, 99.9)]));

    await fetchYearRatings({
      year: 2025,
      teams: new Set([254]),
      authKey: 'k',
      fetchFn,
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('throws with the status when the API refuses', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('nope', { status: 401 }));

    await expect(
      fetchYearRatings({
        year: 2025,
        teams: new Set([254]),
        authKey: 'bad',
        fetchFn,
      }),
    ).rejects.toThrow(/401/);
  });

  it('throws when the response shape is not what the spec promises', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ teams: 'oops' }), { status: 200 }),
      );

    await expect(
      fetchYearRatings({
        year: 2025,
        teams: new Set([254]),
        authKey: 'k',
        fetchFn,
      }),
    ).rejects.toThrow(/nextPage/);
  });
});
