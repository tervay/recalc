import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { fetchYearRatings } from 'scripts/knowledge/match13';
import { parseKnowledgeSource } from 'scripts/knowledge/source';

import type { KnowledgeEntry } from '~/lib/knowledge/schema';

const SOURCE_PATH = 'knowledge/teams.yaml';
const OUTPUT_PATH = 'app/genData/knowledge/teams.json';

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const authKey = process.env.M13_AUTH_KEY;
  if (!authKey) {
    throw new Error(
      'M13_AUTH_KEY is not set. Add it to .env (see .env.example).',
    );
  }

  const source = parseKnowledgeSource(await readFile(SOURCE_PATH, 'utf-8'));

  const teamsByYear = new Map<number, Set<number>>();
  for (const { year, team } of source) {
    const teams = teamsByYear.get(year) ?? new Set<number>();
    teams.add(team);
    teamsByYear.set(year, teams);
  }

  // Years are independent, so fetch them at the same time.
  const ratingsByYear = new Map(
    await Promise.all(
      [...teamsByYear].map(
        async ([year, teams]) =>
          [year, await fetchYearRatings({ year, teams, authKey })] as const,
      ),
    ),
  );

  const output: KnowledgeEntry[] = source
    .map((entry) => ({
      ...entry,
      rating: ratingsByYear.get(entry.year)?.get(entry.team) ?? null,
    }))
    .sort((a, b) => b.year - a.year || a.team - b.team);

  const unrated = output.filter((e) => e.rating === null);
  for (const e of unrated) {
    console.warn(`No Match13 rating for ${e.team} in ${e.year}`);
  }

  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Wrote ${output.length} entries to ${OUTPUT_PATH}`);
}

await main();
