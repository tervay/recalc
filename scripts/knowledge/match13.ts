import * as z from 'zod';

import type { TeamRating } from '~/lib/knowledge/schema';

const BASE_URL = 'https://actions.match13.com';
const PAGE_LIMIT = 1000;

// Only the fields the page uses; zod drops the rest of each row.
const YearTeamsSchema = z.object({
  nextPage: z.number().nullable(),
  teams: z.array(
    z.object({
      teamNumber: z.number(),
      xp: z.number(),
      normXp: z.number(),
      rank: z.number(),
      percentile: z.number(),
    }),
  ),
});

/**
 * Reads Match13's season ratings for `year` and returns those of `teams`.
 * Uses `scope=season`, so offseason events do not count toward XP.
 */
export async function fetchYearRatings({
  year,
  teams,
  authKey,
  fetchFn = fetch,
}: {
  year: number;
  teams: ReadonlySet<number>;
  authKey: string;
  fetchFn?: typeof fetch;
}): Promise<Map<number, TeamRating>> {
  const ratings = new Map<number, TeamRating>();
  let page: number | null = 1;

  while (page !== null && ratings.size < teams.size) {
    const url = new URL(`/v1/years/${year}/teams`, BASE_URL);
    url.searchParams.set('scope', 'season');
    url.searchParams.set('limit', String(PAGE_LIMIT));
    url.searchParams.set('page', String(page));

    const response = await fetchFn(url, {
      headers: { Authorization: `Bearer ${authKey}` },
    });
    if (!response.ok) {
      throw new Error(
        `Match13 ${url.pathname} page ${page} failed: ${response.status} ${await response.text()}`,
      );
    }

    const body = YearTeamsSchema.parse(await response.json());
    for (const { teamNumber, xp, normXp, rank, percentile } of body.teams) {
      if (teams.has(teamNumber)) {
        ratings.set(teamNumber, { xp, normXp, rank, percentile });
      }
    }
    page = body.nextPage;
  }

  return ratings;
}
