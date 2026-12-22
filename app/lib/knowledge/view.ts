import { parseAsArrayOf, parseAsString, parseAsStringLiteral } from 'nuqs';

import type { KnowledgeEntry } from '~/lib/knowledge/schema';
import { ALL_KNOWLEDGE_TAGS, type KnowledgeTag } from '~/lib/knowledge/tags';

/**
 * The /knowledge page's URL params. The MCP tool builds its links with these
 * too, so a link it returns opens the page on the same filters.
 */
export const KNOWLEDGE_QUERY_PARSERS = {
  // A season number, or 'all'.
  year: parseAsString,
  tags: parseAsArrayOf(parseAsStringLiteral(ALL_KNOWLEDGE_TAGS)).withDefault(
    [],
  ),
  team: parseAsString.withDefault(''),
};

export interface KnowledgeFilter {
  /** One season, or 'all' for every season. */
  year: number | 'all';
  /** Every listed tag must be present on an entry. */
  tags: readonly KnowledgeTag[];
  /** Team-number prefix; blank matches every team. */
  team: string;
}

export function knowledgeYears(entries: readonly KnowledgeEntry[]): number[] {
  return [...new Set(entries.map((e) => e.year))].sort((a, b) => b - a);
}

export function filterEntries(
  entries: readonly KnowledgeEntry[],
  filter: KnowledgeFilter,
): KnowledgeEntry[] {
  const teamPrefix = filter.team.trim();
  return entries
    .filter(
      (e) =>
        (filter.year === 'all' || e.year === filter.year) &&
        filter.tags.every((tag) => e.tags.includes(tag)) &&
        String(e.team).startsWith(teamPrefix),
    )
    .sort(compareByXp);
}

// Normalized XP shares one scale across seasons, so 'all' ranks them together.
function compareByXp(a: KnowledgeEntry, b: KnowledgeEntry): number {
  // Unrated teams sort after every rated team.
  const xpA = a.rating?.normXp ?? -Infinity;
  const xpB = b.rating?.normXp ?? -Infinity;
  if (xpA !== xpB) return xpB - xpA;
  // normXp is rounded, so ties are common. Raw XP decides Match13's rank, but
  // it only shares a scale within one season.
  if (a.year === b.year && a.rating && b.rating) {
    const rawDiff = b.rating.xp - a.rating.xp;
    if (rawDiff !== 0) return rawDiff;
  }
  if (a.team !== b.team) return a.team - b.team;
  return b.year - a.year;
}
