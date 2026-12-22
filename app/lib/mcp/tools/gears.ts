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
  diametralPitch: z.number().positive().default(20).meta({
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
  example: 'How far apart should I bore holes for a 14T and 50T 20 DP gear?',
  inputSchema: gearsInputSchema,
  run: gears,
});
