import type * as z from 'zod';

import { chainsCalculator } from '~/lib/calculators/chains';
import { calculateCenters } from '~/lib/math/chains';
import {
  calculatorLink,
  calculatorSchema,
  closestToTarget,
  out,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import { sprocketPitchDiameter } from '~/lib/models/Sprocket';

export const chainsInputSchema = calculatorSchema(chainsCalculator);

export function chains(input: z.output<typeof chainsInputSchema>) {
  const { pitch, p1Teeth, p2Teeth, desiredCenter } = input;
  const unit = desiredCenter.units();

  const minimumCenter = sprocketPitchDiameter(pitch, p1Teeth)
    .add(sprocketPitchDiameter(pitch, p2Teeth))
    .div(2);
  if (desiredCenter.lt(minimumCenter)) {
    throw new ToolInputError(
      `Desired center must be at least ${out(minimumCenter, unit).value} ${unit} for these sprockets.`,
    );
  }

  const result = calculateCenters(
    pitch,
    p1Teeth,
    p2Teeth,
    desiredCenter,
    input.extraCenter,
    input.allowHalfLinks,
  );
  const options = (['smaller', 'larger'] as const)
    .filter((choice) => result[choice].links > 0)
    .map((choice) => ({
      choice,
      links: result[choice].links,
      centerDistance: out(result[choice].distance, unit),
      differenceFromTarget: out(result[choice].differenceFromTarget, unit),
    }));
  if (options.length === 0) {
    throw new ToolInputError('No chain fits these sprockets at this center.');
  }

  return {
    options,
    recommended: closestToTarget(options),
    link: calculatorLink(chainsCalculator, input),
  };
}

export const chainsTool = defineCalculatorTool({
  calculator: chainsCalculator,
  title: 'Chain calculator',
  description:
    'Roller chain link counts and center distances closest to a target center for two sprockets.',
  examples: [
    'Which #25 chain fits a 16T and 32T sprocket about 8 in apart?',
    'For #35 chain on a 15T and 45T sprocket at 300 mm centers, is a half link worth it?',
    'Size a #25 chain for 22T to 22T on a 12 in arm, leaving 0.05 in extra center for stretch.',
  ],
  inputSchema: chainsInputSchema,
  run: chains,
});
