import * as z from 'zod';

import { chainsCalculator } from '~/lib/calculators/chains';
import { calculateCenters } from '~/lib/math/chains';
import {
  calculatorLink,
  closestToTarget,
  lengthSchema,
  quantityDefault,
  teethSchema,
  toLength,
  toMeasurement,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import { sprocketPitchDiameter } from '~/lib/models/Sprocket';

const PAGE = chainsCalculator.params;

export const chainsInputSchema = z.object({
  pitch: lengthSchema
    .default(quantityDefault(PAGE.pitch.defaultValue, 'in'))
    .meta({ description: 'Chain pitch. #25 is 0.25 in, #35 is 0.375 in.' }),
  sprocket1Teeth: teethSchema('Teeth on the first sprocket'),
  sprocket2Teeth: teethSchema('Teeth on the second sprocket'),
  targetCenter: lengthSchema.meta({
    description: 'Desired center-to-center distance. Results use its unit.',
  }),
  extraCenter: lengthSchema.optional().meta({
    description: 'Extra center distance added for tensioning or chain stretch',
  }),
  allowHalfLinks: z
    .boolean()
    .default(PAGE.allowHalfLinks.defaultValue)
    .meta({ description: 'Allow odd link counts (needs a half link)' }),
});

export function chains(input: z.output<typeof chainsInputSchema>) {
  const unit = input.targetCenter.unit;
  const pitch = toMeasurement(input.pitch);
  const targetCenter = toMeasurement(input.targetCenter);
  const extraCenter = toMeasurement(input.extraCenter ?? { value: 0, unit });

  const minimumCenter = sprocketPitchDiameter(pitch, input.sprocket1Teeth)
    .add(sprocketPitchDiameter(pitch, input.sprocket2Teeth))
    .div(2);
  if (targetCenter.lt(minimumCenter)) {
    throw new ToolInputError(
      `Target center must be at least ${toLength(minimumCenter, unit).value} ${unit} for these sprockets.`,
    );
  }

  const result = calculateCenters(
    pitch,
    input.sprocket1Teeth,
    input.sprocket2Teeth,
    targetCenter,
    extraCenter,
    input.allowHalfLinks,
  );
  const options = (['smaller', 'larger'] as const)
    .filter((choice) => result[choice].links > 0)
    .map((choice) => ({
      choice,
      links: result[choice].links,
      centerDistance: toLength(result[choice].distance, unit),
      differenceFromTarget: toLength(result[choice].differenceFromTarget, unit),
    }));
  if (options.length === 0) {
    throw new ToolInputError('No chain fits these sprockets at this center.');
  }

  return {
    options,
    recommended: closestToTarget(options),
    link: calculatorLink(chainsCalculator, {
      pitch,
      p1Teeth: input.sprocket1Teeth,
      p2Teeth: input.sprocket2Teeth,
      desiredCenter: targetCenter,
      extraCenter,
      allowHalfLinks: input.allowHalfLinks,
    }),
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
