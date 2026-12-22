import * as z from 'zod';

import { ratioCalculator } from '~/lib/calculators/ratio';
import { calculateInverseRatio, calculateNetRatio } from '~/lib/math/ratio';
import { calculatorLink } from '~/lib/mcp/io';
import { defineCalculatorTool } from '~/lib/mcp/tool';

export const ratioInputSchema = z.object({
  stages: z
    .array(
      z.tuple([
        z
          .number()
          .positive()
          .meta({ description: 'Driving (input side) teeth' }),
        z
          .number()
          .positive()
          .meta({ description: 'Driven (output side) teeth' }),
      ]),
    )
    .min(1)
    .max(20)
    .meta({
      description:
        'Stages in order from the motor, each [driving teeth, driven teeth]. Example: [[12, 60], [18, 36]].',
    }),
});

export function ratio({ stages }: z.output<typeof ratioInputSchema>) {
  const netRatio = calculateNetRatio(stages);
  const reduction = calculateInverseRatio(netRatio);
  return {
    netRatio,
    reduction,
    label:
      netRatio <= 1
        ? `${reduction.toFixed(3)}:1 reduction`
        : `${netRatio.toFixed(3)}:1 overdrive`,
    link: calculatorLink(ratioCalculator, { ratioPairs: stages }),
  };
}

export const ratioTool = defineCalculatorTool({
  calculator: ratioCalculator,
  title: 'Ratio calculator',
  description:
    'Net ratio of a multi-stage gear, belt, or chain reduction from tooth counts.',
  examples: [
    'What is the total reduction of a 12:60 stage into an 18:36 stage?',
    'My swerve drive is 14:50, then 27:17, then 15:45. What is the overall ratio?',
    'Is a 36T pulley driving an 18T pulley an overdrive or a reduction, and by how much?',
  ],
  inputSchema: ratioInputSchema,
  run: ratio,
});
