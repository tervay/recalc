import * as z from 'zod';

import { beltsCalculator } from '~/lib/calculators/belts';
import {
  type BeltResult,
  calculateClosestCenters,
  calculateCustomBeltCenter,
} from '~/lib/math/belts';
import {
  calculatorLink,
  closestToTarget,
  type LengthUnit,
  lengthSchema,
  lengthUnitSchema,
  quantityDefault,
  teethSchema,
  toLength,
  toMeasurement,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import { SimplePulley } from '~/lib/models/Pulley';

const PAGE = beltsCalculator.params;

export const beltsInputSchema = z.object({
  pitch: lengthSchema
    .default(quantityDefault(PAGE.pitch.defaultValue, 'mm'))
    .meta({
      description: 'Belt pitch. HTD is 5 mm, GT2 is 3 mm, RT25 is 0.25 in.',
    }),
  toothIncrement: z
    .int()
    .positive()
    .max(100)
    .default(PAGE.toothIncrement.defaultValue)
    .meta({
      description:
        'Belts come in tooth counts that are multiples of this. 5 for HTD and GT2, 8 for RT25.',
    }),
  pulley1Teeth: teethSchema('Teeth on the first pulley'),
  pulley2Teeth: teethSchema('Teeth on the second pulley'),
  targetCenter: lengthSchema.optional().meta({
    description: 'Desired center-to-center distance. Give this or beltTeeth.',
  }),
  beltTeeth: teethSchema(
    'Teeth on a belt you already chose. Give this or targetCenter.',
  ).optional(),
  extraCenter: lengthSchema
    .optional()
    .meta({ description: 'Extra center distance added for belt tension' }),
  outputUnit: lengthUnitSchema.optional().meta({
    description:
      'Unit for results. Defaults to the unit of targetCenter, or in.',
  }),
});

const describeBelt = (result: BeltResult, unit: LengthUnit) => ({
  beltTeeth: result.belt.teeth,
  beltLength: toLength(result.belt.length, unit),
  centerDistance: toLength(result.distance, unit),
  gapBetweenPulleys: toLength(result.gapBetweenPulleys, unit),
  pulley1TeethInMesh: result.p1TeethInMesh,
  pulley2TeethInMesh: result.p2TeethInMesh,
});

export function belts(input: z.output<typeof beltsInputSchema>) {
  if ((input.targetCenter === undefined) === (input.beltTeeth === undefined)) {
    throw new ToolInputError('Give exactly one of targetCenter and beltTeeth.');
  }
  const unit = input.outputUnit ?? input.targetCenter?.unit ?? 'in';
  const pitch = toMeasurement(input.pitch);
  const extraCenter = toMeasurement(input.extraCenter ?? { value: 0, unit });
  const p1 = new SimplePulley(input.pulley1Teeth, pitch);
  const p2 = new SimplePulley(input.pulley2Teeth, pitch);
  const defaults = beltsCalculator.params;
  const linkState = {
    pitch,
    toothIncrement: input.toothIncrement,
    p1Teeth: input.pulley1Teeth,
    p2Teeth: input.pulley2Teeth,
    extraCenter,
    useCustomBelt: input.beltTeeth !== undefined,
    customBeltTeeth: input.beltTeeth ?? defaults.customBeltTeeth.defaultValue,
    desiredCenter: input.targetCenter
      ? toMeasurement(input.targetCenter)
      : defaults.desiredCenter.defaultValue,
  };
  const link = calculatorLink(beltsCalculator, linkState);

  if (input.beltTeeth !== undefined) {
    const result = calculateCustomBeltCenter(
      p1,
      p2,
      input.beltTeeth,
      extraCenter,
    );
    if (result.distance.scalar <= 0) {
      throw new ToolInputError(
        `A ${input.beltTeeth}-tooth belt is too short to wrap these pulleys.`,
      );
    }
    return {
      options: [{ choice: 'chosen' as const, ...describeBelt(result, unit) }],
      recommended: 'chosen' as const,
      link,
    };
  }

  const targetCenter = linkState.desiredCenter;
  const minimumCenter = p1.pitchDiameter.add(p2.pitchDiameter).div(2);
  if (targetCenter.lt(minimumCenter)) {
    throw new ToolInputError(
      `Target center must be at least ${toLength(minimumCenter, unit).value} ${unit} for these pulleys.`,
    );
  }

  const result = calculateClosestCenters(
    p1,
    p2,
    targetCenter,
    extraCenter,
    input.toothIncrement,
  );
  const options = (['smaller', 'larger'] as const)
    .filter((choice) => result[choice].belt.teeth > 0)
    .map((choice) => ({
      choice,
      ...describeBelt(result[choice], unit),
      differenceFromTarget: toLength(result[choice].differenceFromTarget, unit),
    }));
  if (options.length === 0) {
    throw new ToolInputError('No belt fits these pulleys at this center.');
  }

  return { options, recommended: closestToTarget(options), link };
}

export const beltsTool = defineCalculatorTool({
  calculator: beltsCalculator,
  title: 'Belt calculator',
  description:
    'Timing belt sizes closest to a target center for two pulleys, or the center distance for a chosen belt, with teeth in mesh.',
  examples: [
    'Pick an HTD belt for an 18T and 36T pulley near 5 in centers, and check teeth in mesh.',
    'I already bought a 150T HTD belt. What center distance does it give with two 24T pulleys?',
    'My plate has 120 mm between bearing bores for a 12T and 60T GT2 stage. Which belt is closest, and how far off is it?',
  ],
  inputSchema: beltsInputSchema,
  run: belts,
});
