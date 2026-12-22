import * as z from 'zod';

import { KnowledgeTagSchema } from '~/lib/knowledge/tags';

// FRC's first season. The upper bound only catches typos like 20255.
export const MIN_YEAR = 1992;
export const MAX_YEAR = 2100;

// Only http(s), so a hand-edited link can never become a `javascript:` href.
const LinkSchema = z.url({ protocol: /^https?$/ });

// Older source and generated files use a single URL.
const DiscussionSchema = z
  .union([LinkSchema, z.array(LinkSchema)])
  .transform((links) => (typeof links === 'string' ? [links] : links))
  .optional();

/** One team-year as written in `knowledge/teams.yaml`. */
export const KnowledgeSourceEntrySchema = z
  .strictObject({
    team: z.int().positive(),
    year: z.int().min(MIN_YEAR).max(MAX_YEAR),
    code: LinkSchema.optional(),
    cad: LinkSchema.optional(),
    binder: LinkSchema.optional(),
    reveal: LinkSchema.optional(),
    behindTheBumpers: LinkSchema.optional(),
    // Threads about the release do not count as releases on their own.
    discussion: DiscussionSchema,
    tags: z.array(KnowledgeTagSchema).default([]),
  })
  .refine(
    (e) =>
      e.code !== undefined || e.cad !== undefined || e.binder !== undefined,
    { error: 'needs at least one of code, cad, binder' },
  );

export type KnowledgeSourceEntry = z.infer<typeof KnowledgeSourceEntrySchema>;

export const TeamRatingSchema = z.object({
  /** Season-specific; its scale changes with each game. */
  xp: z.number(),
  /** Match13's normalized rating, on one scale across seasons. */
  normXp: z.number(),
  rank: z.number(),
  percentile: z.number(),
});

export type TeamRating = z.infer<typeof TeamRatingSchema>;

/**
 * One team-year as the page reads it from `app/genData/knowledge/teams.json`.
 * `rating` is null when Match13 has no row for the team that season.
 */
export const KnowledgeEntrySchema = z.object({
  team: z.int(),
  year: z.int(),
  code: z.string().optional(),
  cad: z.string().optional(),
  binder: z.string().optional(),
  reveal: LinkSchema.optional(),
  behindTheBumpers: LinkSchema.optional(),
  discussion: DiscussionSchema,
  tags: z.array(KnowledgeTagSchema),
  rating: TeamRatingSchema.nullable(),
});

export type KnowledgeEntry = z.infer<typeof KnowledgeEntrySchema>;

export const KnowledgeFileSchema = z.array(KnowledgeEntrySchema);
