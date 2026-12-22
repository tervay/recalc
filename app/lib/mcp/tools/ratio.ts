import type * as z from 'zod';

import { ratioCalculator } from '~/lib/calculators/ratio';
import { calculateInverseRatio, calculateNetRatio } from '~/lib/math/ratio';
import { calculatorLink, calculatorSchema } from '~/lib/mcp/io';
import { defineCalculatorTool } from '~/lib/mcp/tool';

export const ratioInputSchema = calculatorSchema(ratioCalculator);

export function ratio(input: z.output<typeof ratioInputSchema>) {
  const netRatio = calculateNetRatio(input.ratioPairs);
  const reduction = calculateInverseRatio(netRatio);
  return {
    netRatio,
    reduction,
    label:
      netRatio <= 1
        ? `${reduction.toFixed(3)}:1 reduction`
        : `${netRatio.toFixed(3)}:1 overdrive`,
    link: calculatorLink(ratioCalculator, input),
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
