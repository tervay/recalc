import * as z from 'zod';

import { gearsCalculator } from '~/lib/calculators/gears';
import { calculateSpacing } from '~/lib/math/gears';
import {
  calculatorLink,
  lengthUnitSchema,
  teethSchema,
  toLength,
} from '~/lib/mcp/io';
import { defineCalculatorTool } from '~/lib/mcp/tool';

export const gearsInputSchema = z.object({
  gear1Teeth: teethSchema('Teeth on the first gear'),
  gear2Teeth: teethSchema('Teeth on the second gear'),
  diametralPitch: z
    .number()
    .positive()
    .default(gearsCalculator.params.gearDP.defaultValue)
    .meta({
      description:
        'Diametral pitch (teeth per inch of pitch diameter). FRC gears are usually 20 DP.',
    }),
  outputUnit: lengthUnitSchema.default('in'),
});

export function gears({
  gear1Teeth,
  gear2Teeth,
  diametralPitch,
  outputUnit,
}: z.output<typeof gearsInputSchema>) {
  return {
    centerDistance: toLength(
      calculateSpacing(gear1Teeth, gear2Teeth, diametralPitch),
      outputUnit,
    ),
    link: calculatorLink(gearsCalculator, {
      gear1Teeth,
      gear2Teeth,
      gearDP: diametralPitch,
    }),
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
