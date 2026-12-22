import type * as z from 'zod';

import { gearsCalculator } from '~/lib/calculators/gears';
import { calculateSpacing } from '~/lib/math/gears';
import {
  calculatorLink,
  calculatorSchema,
  lengthUnitSchema,
  toLength,
} from '~/lib/mcp/io';
import { defineCalculatorTool } from '~/lib/mcp/tool';

export const gearsInputSchema = calculatorSchema(gearsCalculator).extend({
  outputUnit: lengthUnitSchema.default(gearsCalculator.outputs.spacing.unit),
});

export function gears({
  outputUnit,
  ...input
}: z.output<typeof gearsInputSchema>) {
  const { gear1Teeth, gear2Teeth, gearDP } = input;
  return {
    centerDistance: toLength(
      calculateSpacing(gear1Teeth, gear2Teeth, gearDP),
      outputUnit,
    ),
    link: calculatorLink(gearsCalculator, input),
  };
}

export const gearsTool = defineCalculatorTool({
  calculator: gearsCalculator,
  title: 'Gear calculator',
  description:
    'Center-to-center distance for two meshing spur gears from tooth counts and diametral pitch.',
  examples: [
    'How far apart should I bore holes for a 14T and 50T 20 DP gear?',
    'What is the center distance in mm for a 12T pinion on a 72T 32 DP gear?',
    'Check my CAD: I have 2.6 in between a 20T and 84T 20 DP gear. Is that right?',
  ],
  inputSchema: gearsInputSchema,
  run: gears,
});
