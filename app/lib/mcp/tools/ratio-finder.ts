import * as z from 'zod';

import { ratioFinderCalculator } from '~/lib/calculators/ratio-finder';
import {
  findGearboxes,
  type FindGearboxesFilters,
  type GearboxSolution,
} from '~/lib/math/ratioFinder.worker';
import { calculatorLink } from '~/lib/mcp/io';
import { defineCalculatorTool } from '~/lib/mcp/tool';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  STAGE_FAMILIES,
  type StageFamily,
  zBoreSchema,
  zStageFamilySchema,
} from '~/lib/types/common';

const PAGE = ratioFinderCalculator.params;
const DECIMALS = 4;
const MAX_STAGES = 3;
// Claude Code cuts MCP output off at 25,000 tokens by default. These caps keep
// the largest allowed answer well under that; the defaults stay near 5,000.
const MAX_SOLUTIONS = 20;
const MAX_PARTS_PER_STAGE = 5;

/**
 * Each choice the tool offers, and the page param whose default decides
 * whether the choice is on when the agent leaves the list out.
 */
const VENDOR_PARAMS = {
  REV: 'enableREV',
  WCP: 'enableWCP',
  AndyMark: 'enableAM',
  Thrifty: 'enableTTB',
  LastAnvil: 'enableLastAnvil',
  SDS: 'enableSDS',
  Swyft: 'enableSwyft',
} as const;
const TYPE_PARAMS = {
  '20DP gear': 'enable20DP',
  '32DP gear': 'enable32DP',
  'GT2 belt': 'enableGT2',
  'HTD belt': 'enableHTD',
  'RT25 belt': 'enableRT25',
  '#25 chain': 'enable25Chain',
  '#35 chain': 'enable35Chain',
  planetary: 'enablePlanetaries',
} as const;
const BORE_PARAMS = {
  '1/2" Hex': 'enableBore12Hex',
  '3/8" Hex': 'enableBore38Hex',
  '1.125" Round': 'enableBore1125',
  MAXSpline: 'enableBoreMAXSpline',
  SplineXL: 'enableBoreSplineXL',
  '5mm Hex': 'enableBore5mmHex',
  '1/4" Round': 'enableBore14Round',
  HXL: 'enableBoreHXL',
} as const;
const CUSTOM_PARAMS = {
  gears: 'enableCustomGears',
  pulleys: 'enableCustomPulleys',
  sprockets: 'enableCustomSprockets',
} as const;

type ToggleParam = keyof typeof PAGE & `enable${string}`;

function choices<const C extends string>(map: Record<C, ToggleParam>) {
  const names = Object.keys(map).filter((k): k is C => k in map);
  const [first, ...rest] = names;
  if (first === undefined) throw new Error('empty choice map');
  const schema = z.enum([first, ...rest]);
  const pageDefault = names.filter((n) => PAGE[map[n]].defaultValue);
  return { schema, pageDefault };
}

const vendors = choices(VENDOR_PARAMS);
const types = choices(TYPE_PARAMS);
const bores = choices(BORE_PARAMS);
const custom = choices(CUSTOM_PARAMS);

const teethRangeSchema = (min: number, max: number) =>
  z
    .object({
      min: z.int().positive().max(200),
      max: z.int().positive().max(200),
    })
    .refine((r) => r.min <= r.max, 'min must not exceed max')
    .default({ min, max });

const unique = (items: readonly unknown[]) =>
  new Set(items).size === items.length;

export const ratioFinderInputSchema = z.object({
  targetReduction: z
    .number()
    .positive()
    .default(PAGE.targetReduction.defaultValue.asNumber())
    .meta({
      description:
        'Motor turns per output turn. Above 1 is a reduction, below 1 an overdrive.',
    }),
  tolerance: z
    .number()
    .nonnegative()
    .default(PAGE.targetReductionErrorThreshold.defaultValue)
    .meta({
      description:
        'Largest accepted difference between a solution and the target, in ratio units (0.25 accepts 19.75:1 to 20.25:1 for a 20:1 target).',
    }),
  startingBores: z
    .array(zBoreSchema)
    .min(1)
    .refine(unique, 'bores must not repeat')
    .default(PAGE.startingBore.defaultValue)
    .meta({
      description:
        'Bores the first stage can mount on: the motor shaft (such as SplineXS, Falcon, Vortex) or an input shaft such as 1/2" Hex.',
    }),
  vendors: z
    .array(vendors.schema)
    .refine(unique, 'vendors must not repeat')
    .default(vendors.pageDefault)
    .meta({ description: 'Vendors whose parts may be used' }),
  types: z
    .array(types.schema)
    .refine(unique, 'types must not repeat')
    .default(types.pageDefault)
    .meta({
      description:
        'Gear pitches, belt profiles, chain sizes, and planetaries allowed',
    }),
  bores: z
    .array(bores.schema)
    .refine(unique, 'bores must not repeat')
    .default(bores.pageDefault)
    .meta({
      description:
        'Shaft bores allowed on parts after the motor. Motor bores are always allowed on the first stage when listed in startingBores.',
    }),
  customParts: z
    .array(custom.schema)
    .refine(unique, 'custom parts must not repeat')
    .default(custom.pageDefault)
    .meta({
      description:
        'Also consider tooth counts no vendor sells, for parts you will make yourself',
    }),
  gearTeeth: teethRangeSchema(
    PAGE.minGearTeeth.defaultValue,
    PAGE.maxGearTeeth.defaultValue,
  ),
  pulleyTeeth: teethRangeSchema(
    PAGE.minPulleyTeeth.defaultValue,
    PAGE.maxPulleyTeeth.defaultValue,
  ),
  sprocketTeeth: teethRangeSchema(
    PAGE.minSprocketTeeth.defaultValue,
    PAGE.maxSprocketTeeth.defaultValue,
  ),
  stages: z.array(z.array(zStageFamilySchema)).max(MAX_STAGES).optional().meta({
    description:
      'Families allowed in each stage, in order from the motor, such as [["Belt"], ["Gear"]]. An empty or missing entry allows any family. The search uses one or two stages, and three only when nothing shorter reaches the target.',
  }),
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

const round = (value: number) => Number(value.toFixed(DECIMALS));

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

export async function ratioFinder(input: Input) {
  const targetReduction =
    input.targetReduction >= 1
      ? new Ratio(input.targetReduction, RatioType.REDUCTION)
      : new Ratio(1 / input.targetReduction, RatioType.STEP_UP);

  const stageConstraints = input.stages ?? [];
  const vendor = (v: (typeof input.vendors)[number]) =>
    input.vendors.includes(v);
  const type = (t: (typeof input.types)[number]) => input.types.includes(t);
  const bore = (b: (typeof input.bores)[number]) => input.bores.includes(b);
  const customPart = (c: (typeof input.customParts)[number]) =>
    input.customParts.includes(c);
  const filters: FindGearboxesFilters = {
    minGearTeeth: input.gearTeeth.min,
    maxGearTeeth: input.gearTeeth.max,
    minPulleyTeeth: input.pulleyTeeth.min,
    maxPulleyTeeth: input.pulleyTeeth.max,
    minSprocketTeeth: input.sprocketTeeth.min,
    maxSprocketTeeth: input.sprocketTeeth.max,
    enableREV: vendor('REV'),
    enableWCP: vendor('WCP'),
    enableAM: vendor('AndyMark'),
    enableTTB: vendor('Thrifty'),
    enableLastAnvil: vendor('LastAnvil'),
    enableSDS: vendor('SDS'),
    enableSwyft: vendor('Swyft'),
    enable20DP: type('20DP gear'),
    enable32DP: type('32DP gear'),
    enableGT2: type('GT2 belt'),
    enableHTD: type('HTD belt'),
    enableRT25: type('RT25 belt'),
    enable25Chain: type('#25 chain'),
    enable35Chain: type('#35 chain'),
    enablePlanetaries: type('planetary'),
    enableBore12Hex: bore('1/2" Hex'),
    enableBore38Hex: bore('3/8" Hex'),
    enableBore1125: bore('1.125" Round'),
    enableBoreMAXSpline: bore('MAXSpline'),
    enableBoreSplineXL: bore('SplineXL'),
    enableBore5mmHex: bore('5mm Hex'),
    enableBore14Round: bore('1/4" Round'),
    enableBoreHXL: bore('HXL'),
    enableCustomGears: customPart('gears'),
    enableCustomPulleys: customPart('pulleys'),
    enableCustomSprockets: customPart('sprockets'),
    stageConstraints,
  };

  const result = await findGearboxes(
    targetReduction.toDict(),
    input.tolerance,
    input.startingBores,
    filters,
  );

  const target = targetReduction.asNumber();
  const solutions = result.solutions.slice(0, input.maxSolutions).map((s) => ({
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
      driving: describeSide(stage.from, input.maxPartsPerStage),
      driven: describeSide(stage.to, input.maxPartsPerStage),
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

  const link = calculatorLink(ratioFinderCalculator, {
    ...filters,
    targetReduction,
    targetReductionErrorThreshold: input.tolerance,
    startingBore: input.startingBores,
    stageConstraints,
  });

  return {
    totalSolutions: result.count,
    solutions,
    warnings,
    link,
  };
}

export const ratioFinderTool = defineCalculatorTool({
  calculator: ratioFinderCalculator,
  title: 'Ratio finder',
  description: `Searches real vendor gears, pulleys, sprockets, and planetaries (${Object.keys(VENDOR_PARAMS).join(', ')}) for one-, two-, or three-stage gearboxes that hit a target reduction. Returns the best solutions with tooth counts and part numbers for each stage. Stage families are ${STAGE_FAMILIES.join(', ')}.`,
  examples: [
    'Find a 20:1 gearbox for a Kraken X60 using only REV and WCP parts.',
    'I need about 9:1 in two stages with a belt first stage and gears second. What tooth counts and parts work?',
    'What is the closest I can get to 45:1 from a NEO without planetaries?',
  ],
  inputSchema: ratioFinderInputSchema,
  run: ratioFinder,
});
