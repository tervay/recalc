import * as z from 'zod';

import { ratioFinderCalculator } from '~/lib/calculators/ratio-finder';
import {
  findGearboxes,
  type GearboxSolution,
} from '~/lib/math/ratioFinder.worker';
import { calculatorLink, calculatorSchema, round } from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import { STAGE_FAMILIES, type StageFamily } from '~/lib/types/common';

// Claude Code cuts MCP output off at 25,000 tokens by default. These caps keep
// the largest allowed answer well under that; the defaults stay near 5,000.
const MAX_SOLUTIONS = 20;
const MAX_PARTS_PER_STAGE = 5;
const VENDORS = [
  'REV',
  'WCP',
  'AndyMark',
  'Thrifty',
  'LastAnvil',
  'SDS',
  'Swyft',
];

export const ratioFinderInputSchema = calculatorSchema(
  ratioFinderCalculator,
).extend({
  maxSolutions: z
    .int()
    .min(1)
    .max(MAX_SOLUTIONS)
    .default(10)
    .meta({ description: 'How many of the best solutions to return' }),
  maxPartsPerStage: z.int().min(1).max(MAX_PARTS_PER_STAGE).default(3).meta({
    description:
      'How many matching parts to list for each side of a stage; the rest are counted',
  }),
});

type Input = z.output<typeof ratioFinderInputSchema>;
type Sku = GearboxSolution['stages'][number]['from']['skus'][number];

const FAMILY_LABEL: Record<Sku['family'], StageFamily> = {
  Gear: 'Gear',
  Pulley: 'Belt',
  Sprocket: 'Chain',
  Planetary: 'Planetary',
};

function typeLabel(sku: Sku) {
  if (sku.family === 'Gear') return `${sku.pitch}DP gear`;
  if (sku.family === 'Pulley') {
    if (sku.pitch === '3') return 'GT2 pulley';
    if (sku.pitch === '5') return 'HTD pulley';
    return 'RT25 pulley';
  }
  if (sku.family === 'Sprocket') return `${sku.pitch} sprocket`;
  return `planetary ${sku.pitch}`;
}

const describePart = (sku: Sku) => ({
  sku: sku.sku,
  vendor: sku.vendor,
  type: typeLabel(sku),
  bore: sku.bore,
  // Custom parts have no product page.
  url: sku.url === '#' ? null : sku.url,
});

function describeSide(
  side: GearboxSolution['stages'][number]['from'],
  limit: number,
) {
  return {
    teeth: side.teeth,
    parts: side.skus.slice(0, limit).map(describePart),
    totalParts: side.skus.length,
  };
}

export async function ratioFinder({
  maxSolutions,
  maxPartsPerStage,
  ...filters
}: Input) {
  const { targetReduction } = filters;
  for (const part of ['Gear', 'Pulley', 'Sprocket'] as const) {
    if (filters[`min${part}Teeth`] > filters[`max${part}Teeth`]) {
      throw new ToolInputError(
        `min${part}Teeth must not exceed max${part}Teeth.`,
      );
    }
  }

  const result = await findGearboxes(
    targetReduction.toDict(),
    filters.targetReductionErrorThreshold,
    filters.startingBore,
    filters,
  );

  const target = targetReduction.asNumber();
  const solutions = result.solutions.slice(0, maxSolutions).map((s) => ({
    reduction: round(s.ratio),
    errorFromTarget: round(s.ratio - target),
    stages: s.stages.map((stage) => ({
      families: [
        ...new Set(
          [...stage.from.skus, ...stage.to.skus].map(
            (sku) => FAMILY_LABEL[sku.family],
          ),
        ),
      ],
      driving: describeSide(stage.from, maxPartsPerStage),
      driven: describeSide(stage.to, maxPartsPerStage),
    })),
  }));

  const warnings: string[] = [];
  if (result.count === 0) {
    warnings.push(
      'No gearbox reaches the target with these parts. Try a larger tolerance, more vendors or types, more starting bores, or custom parts.',
    );
  }
  if (result.autoExpandedToThreeStage) {
    warnings.push(
      'No one- or two-stage gearbox reaches the target, so these use three stages.',
    );
  }

  return {
    totalSolutions: result.count,
    solutions,
    warnings,
    link: calculatorLink(ratioFinderCalculator, filters),
  };
}

export const ratioFinderTool = defineCalculatorTool({
  calculator: ratioFinderCalculator,
  title: 'Ratio finder',
  description: `Searches real vendor gears, pulleys, sprockets, and planetaries (${VENDORS.join(', ')}) for one-, two-, or three-stage gearboxes that hit a target reduction. Returns the best solutions with tooth counts and part numbers for each stage. Stage families are ${STAGE_FAMILIES.join(', ')}.`,
  examples: [
    'Find a 20:1 gearbox for a Kraken X60 using only REV and WCP parts.',
    'I need about 9:1 in two stages with a belt first stage and gears second. What tooth counts and parts work?',
    'What is the closest I can get to 45:1 from a NEO without planetaries?',
  ],
  inputSchema: ratioFinderInputSchema,
  run: ratioFinder,
});
