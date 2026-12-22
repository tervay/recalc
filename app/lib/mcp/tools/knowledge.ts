import { createSerializer } from 'nuqs';
import * as z from 'zod';

import { strictlyEncodeQueryString } from '~/lib/copyLink';
import {
  type KnowledgeEntry,
  KnowledgeFileSchema,
  MAX_YEAR,
  MIN_YEAR,
} from '~/lib/knowledge/schema';
import { KnowledgeTagSchema } from '~/lib/knowledge/tags';
import {
  filterEntries,
  KNOWLEDGE_QUERY_PARSERS,
  knowledgeYears,
} from '~/lib/knowledge/view';
import { round } from '~/lib/mcp/io';
import { defineTool, ToolInputError } from '~/lib/mcp/tool';

const PAGE_URL = 'https://reca.lc/knowledge';
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

export const knowledgeInputSchema = z.object({
  year: z
    .union([z.int().min(MIN_YEAR).max(MAX_YEAR), z.literal('all')])
    .optional()
    .meta({
      description:
        "FRC season, or 'all' to rank every season together. Defaults to the newest season.",
    }),
  tags: z.array(KnowledgeTagSchema).default([]).meta({
    description:
      'Mechanism tags; an entry must have every one. Most entries have no tags yet, so a tag filter misses untagged robots with that mechanism.',
  }),
  team: z.string().regex(/^\d*$/, 'digits only').default('').meta({
    description:
      'Team number prefix: "254" matches 254 and 2540. Blank matches every team.',
  }),
  limit: z
    .int()
    .min(1)
    .max(MAX_LIMIT)
    .default(DEFAULT_LIMIT)
    .meta({ description: 'Most entries to return, best rated first.' }),
});

type Input = z.output<typeof knowledgeInputSchema>;

let entriesPromise: Promise<KnowledgeEntry[]> | undefined;

// Imported on first call, so the /mcp docs page, which imports every tool for
// its names and examples, does not bundle the data.
function loadEntries(): Promise<KnowledgeEntry[]> {
  entriesPromise ??= import('~/genData/knowledge/teams.json').then((module) =>
    KnowledgeFileSchema.parse(module.default),
  );
  return entriesPromise;
}

function describeEntry(entry: KnowledgeEntry) {
  const { team, year, tags, rating } = entry;
  return {
    team,
    year,
    rating: rating && {
      rank: rating.rank,
      normXp: rating.normXp,
      percentile: round(rating.percentile),
    },
    tags,
    // Only the releases that exist, so an agent cannot mistake a blank for one.
    links: Object.fromEntries(
      Object.entries({
        code: entry.code,
        cad: entry.cad,
        binder: entry.binder,
        reveal: entry.reveal,
        behindTheBumpers: entry.behindTheBumpers,
        discussion: entry.discussion,
      }).filter(([, value]) => value !== undefined),
    ),
  };
}

function knowledgeLink(
  year: number | 'all',
  tags: Input['tags'],
  team: string,
) {
  const query = createSerializer(KNOWLEDGE_QUERY_PARSERS)({
    year: String(year),
    tags: tags.length > 0 ? tags : null,
    team: team || null,
  });
  return `${PAGE_URL}?${strictlyEncodeQueryString(query.replace(/^\?/, ''))}`;
}

export async function knowledge({ year, tags, team, limit }: Input) {
  const entries = await loadEntries();
  const years = knowledgeYears(entries);
  const resolvedYear = year ?? years[0];
  if (resolvedYear === undefined) {
    throw new ToolInputError('The knowledge library has no entries.');
  }
  // The page falls back to the newest season here; an agent would then
  // report another season's teams as the answer.
  if (resolvedYear !== 'all' && !years.includes(resolvedYear)) {
    throw new ToolInputError(
      `No entries for ${resolvedYear}. Seasons with entries: ${years.join(', ')}.`,
    );
  }

  const matches = filterEntries(entries, { year: resolvedYear, tags, team });
  return {
    total: matches.length,
    entries: matches.slice(0, limit).map(describeEntry),
    link: knowledgeLink(resolvedYear, tags, team),
  };
}

export const knowledgeTool = defineTool({
  name: 'knowledge',
  title: 'FRC release library',
  description:
    'Public code, CAD, and technical binder releases from FRC teams, with reveal and Behind the Bumpers videos and discussion threads, as listed on the ReCalc knowledge page. Filter by season, team, and mechanism tags. Results are ranked by Match13 normalized XP, which shares one scale across seasons.',
  examples: [
    'Which 2022 teams with a turret released their robot code?',
    'Find a CAD release with a four-bar intake.',
    'What has team 254 released over the years?',
  ],
  inputSchema: knowledgeInputSchema,
  run: knowledge,
});
