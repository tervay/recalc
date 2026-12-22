import * as z from 'zod';

/**
 * Mechanism tags for knowledge entries, in display order. Add a tag here
 * (and its label below) before using it in `knowledge/teams.yaml`; the build
 * script rejects any other tag so a typo cannot silently split a filter.
 */
export const KnowledgeTagSchema = z.enum([
  'two-stage-elevator',
  'three-stage-elevator',
  'cascade-elevator',
  'continuous-elevator',
  'single-jointed-arm',
  'double-jointed-arm',
  'telescope',
  'wrist',
  'four-bar',
  'spindexer',
  'dye-rotor',
  'belt-floor',
  'roller-floor',
  'through-bumper-intake',
  'over-bumper-intake',
  'under-bumper-intake',
  'slap-down',
  'rack-and-pinion',
  'hood',
  'turret',
]);

export type KnowledgeTag = z.infer<typeof KnowledgeTagSchema>;

export const ALL_KNOWLEDGE_TAGS: readonly KnowledgeTag[] =
  KnowledgeTagSchema.options;

export const KNOWLEDGE_TAG_LABELS: Record<KnowledgeTag, string> = {
  'two-stage-elevator': '2 Stage Elevator',
  'three-stage-elevator': '3 Stage Elevator',
  'cascade-elevator': 'Cascade Elevator',
  'continuous-elevator': 'Continuous Elevator',
  'single-jointed-arm': 'Single Jointed Arm',
  'double-jointed-arm': 'Double Jointed Arm',
  telescope: 'Telescope',
  wrist: 'Wrist',
  'four-bar': 'Four Bar',
  spindexer: 'Spindexer',
  'dye-rotor': 'Dye Rotor',
  'belt-floor': 'Belt Floor',
  'roller-floor': 'Roller Floor',
  'through-bumper-intake': 'Through Bumper Intake',
  'over-bumper-intake': 'Over Bumper Intake',
  'under-bumper-intake': 'Under Bumper Intake',
  'slap-down': 'Slap Down',
  'rack-and-pinion': 'Rack & Pinion',
  hood: 'Hood',
  turret: 'Turret',
};
