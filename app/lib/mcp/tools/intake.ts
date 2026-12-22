import type * as z from 'zod';

import { intakeCalculator } from '~/lib/calculators/intake';
import {
  calculateAllRecommendedRatiosAndStallTorques,
  calculateLinearSurfaceSpeed,
  calculateRecommendedRatio,
} from '~/lib/math/intake';
import { calculatorLink, calculatorSchema, out, round } from '~/lib/mcp/io';
import { defineCalculatorTool } from '~/lib/mcp/tool';

const OUT = intakeCalculator.outputs;

// The drive motor only helps the page fill in drivetrainSpeed.
export const intakeInputSchema = calculatorSchema(intakeCalculator).omit({
  driveMotor: true,
});

export function intake(input: z.output<typeof intakeInputSchema>) {
  const { motor, ratio, rollerDiameter, travelDistance, drivetrainSpeed } =
    input;

  const surfaceSpeed = calculateLinearSurfaceSpeed(
    motor,
    ratio,
    rollerDiameter,
  );
  const timeToGoal = travelDistance.div(surfaceSpeed);

  const recommendedRatios = calculateAllRecommendedRatiosAndStallTorques(
    drivetrainSpeed,
    rollerDiameter,
    motor,
    input.statorCurrentLimit,
  )
    .toSorted((a, b) => b.stallTorque.sub(a.stallTorque).baseScalar)
    .map((r) => ({
      motor: r.motor.identifier,
      reduction: round(r.ratio.asNumber()),
      stallTorque: out(r.stallTorque, 'N*m'),
    }));

  return {
    surfaceSpeed: out(surfaceSpeed, OUT.surfaceSpeed.unit),
    timeToGoal: out(timeToGoal, OUT.timeToGoal.unit),
    recommendedReductionForMotor: round(
      calculateRecommendedRatio(
        motor,
        drivetrainSpeed,
        rollerDiameter,
      ).asNumber(),
    ),
    recommendedRatios,
    link: calculatorLink(intakeCalculator, input),
  };
}

export const intakeTool = defineCalculatorTool({
  calculator: intakeCalculator,
  title: 'Intake calculator',
  description:
    'Roller surface speed and time for a game piece to cross an intake, plus the reduction for each motor that spins the rollers at twice drivetrain speed and the stall torque it gives at the stator limit, sorted by torque.',
  examples: [
    'How fast is the surface of a 2 in roller on a Kraken X60 at 3:1, and how long does a game piece take to cross 15 in?',
    'What reduction should a 4 in intake roller on a NEO use to outrun a 15 ft/s drivetrain?',
    'Which motor gives my 2 in intake roller the most stall torque at a 40 A stator limit?',
  ],
  inputSchema: intakeInputSchema,
  run: intake,
});
