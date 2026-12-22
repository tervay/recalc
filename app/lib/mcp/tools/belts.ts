import type * as z from 'zod';

import { beltsCalculator } from '~/lib/calculators/belts';
import {
  type BeltResult,
  calculateClosestCenters,
  calculateCustomBeltCenter,
} from '~/lib/math/belts';
import {
  calculatorLink,
  calculatorSchema,
  closestToTarget,
  lengthUnitSchema,
  out,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import { SimplePulley } from '~/lib/models/Pulley';

export const beltsInputSchema = calculatorSchema(beltsCalculator).extend({
  outputUnit: lengthUnitSchema.optional().meta({
    description: 'Unit for results. Defaults to the unit of desiredCenter.',
  }),
});

const describeBelt = (result: BeltResult, unit: string) => ({
  beltTeeth: result.belt.teeth,
  beltLength: out(result.belt.length, unit),
  centerDistance: out(result.distance, unit),
  gapBetweenPulleys: out(result.gapBetweenPulleys, unit),
  pulley1TeethInMesh: result.p1TeethInMesh,
  pulley2TeethInMesh: result.p2TeethInMesh,
});

export function belts({
  outputUnit,
  ...input
}: z.output<typeof beltsInputSchema>) {
  const { pitch, desiredCenter, extraCenter } = input;
  const unit = outputUnit ?? desiredCenter.units();
  const p1 = new SimplePulley(input.p1Teeth, pitch);
  const p2 = new SimplePulley(input.p2Teeth, pitch);
  const link = calculatorLink(beltsCalculator, input);

  if (input.useCustomBelt) {
    const teeth = input.customBeltTeeth;
    const result = calculateCustomBeltCenter(p1, p2, teeth, extraCenter);
    if (result.distance.scalar <= 0) {
      throw new ToolInputError(
        `A ${teeth}-tooth belt is too short to wrap these pulleys.`,
      );
    }
    return {
      options: [{ choice: 'chosen' as const, ...describeBelt(result, unit) }],
      recommended: 'chosen' as const,
      link,
    };
  }

  const minimumCenter = p1.pitchDiameter.add(p2.pitchDiameter).div(2);
  if (desiredCenter.lt(minimumCenter)) {
    throw new ToolInputError(
      `Desired center must be at least ${out(minimumCenter, unit).value} ${unit} for these pulleys.`,
    );
  }

  const result = calculateClosestCenters(
    p1,
    p2,
    desiredCenter,
    extraCenter,
    input.toothIncrement,
  );
  const options = (['smaller', 'larger'] as const)
    .filter((choice) => result[choice].belt.teeth > 0)
    .map((choice) => ({
      choice,
      ...describeBelt(result[choice], unit),
      differenceFromTarget: out(result[choice].differenceFromTarget, unit),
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
