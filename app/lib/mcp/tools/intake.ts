import * as z from 'zod';

import { intakeCalculator } from '~/lib/calculators/intake';
import {
  calculateAllRecommendedRatiosAndStallTorques,
  calculateLinearSurfaceSpeed,
  calculateRecommendedRatio,
} from '~/lib/math/intake';
import {
  calculatorLink,
  lengthSchema,
  motorDefault,
  quantityDefault,
  toMeasurement,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS } from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

const MOTOR_NAMES = ALL_MOTORS.map((m) => m.name);
const DECIMALS = 4;
const PAGE = intakeCalculator.params;

const speedSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['in/s', 'ft/s', 'm/s']),
});

export const intakeInputSchema = z.object({
  motor: z
    .object({
      name: z.enum(MOTOR_NAMES),
      quantity: z.int().min(1).max(12),
    })
    .default(motorDefault(PAGE.motor.defaultValue))
    .meta({ description: 'Motor model and how many drive the rollers' }),
  reduction: z
    .number()
    .positive()
    .default(PAGE.ratio.defaultValue.asNumber())
    .meta({
      description:
        'Motor turns per roller turn. Above 1 is a reduction, below 1 an overdrive.',
    }),
  rollerDiameter: lengthSchema
    .default(quantityDefault(PAGE.rollerDiameter.defaultValue, 'in'))
    .meta({
      description: 'Diameter of the wheels or drum moving the game piece',
    }),
  travelDistance: lengthSchema
    .default(quantityDefault(PAGE.travelDistance.defaultValue, 'in'))
    .meta({
      description: 'Distance the game piece travels through the intake',
    }),
  drivetrainSpeed: speedSchema
    .default(quantityDefault(PAGE.drivetrainSpeed.defaultValue, 'ft/s'))
    .meta({
      description:
        'Floor speed of the drivetrain. Recommended ratios spin the roller surface at twice this speed.',
    }),
  statorLimitAmps: z
    .number()
    .positive()
    .default(PAGE.statorCurrentLimit.defaultValue.to('A').scalar)
    .meta({ description: 'Stator current limit per motor' }),
});

type Input = z.output<typeof intakeInputSchema>;

const round = (value: number) => Number(value.toFixed(DECIMALS));

function out(m: Measurement, unit: string) {
  const value = round(m.to(unit).scalar);
  if (!Number.isFinite(value)) {
    throw new ToolInputError(
      'The inputs produced an undefined result; check for zero or extreme values.',
    );
  }
  return { value, unit };
}

const toRatio = (turns: number) =>
  turns >= 1
    ? new Ratio(turns, RatioType.REDUCTION)
    : new Ratio(1 / turns, RatioType.STEP_UP);

export function intake(input: Input) {
  const motor = Motor.fromName(input.motor.name, input.motor.quantity);
  const ratio = toRatio(input.reduction);
  const rollerDiameter = toMeasurement(input.rollerDiameter);
  const travelDistance = toMeasurement(input.travelDistance);
  const drivetrainSpeed = new Measurement(
    input.drivetrainSpeed.value,
    input.drivetrainSpeed.unit,
  );
  const statorCurrentLimit = new Measurement(input.statorLimitAmps, 'A');

  // The page shows 0 for these; an agent could take 0 as a real answer.
  if (!(rollerDiameter.to('in').scalar > 0)) {
    throw new ToolInputError('The roller diameter must be positive.');
  }
  if (!(travelDistance.to('in').scalar > 0)) {
    throw new ToolInputError('The travel distance must be positive.');
  }
  if (!(drivetrainSpeed.to('ft/s').scalar > 0)) {
    throw new ToolInputError('The drivetrain speed must be positive.');
  }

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
    statorCurrentLimit,
  )
    .toSorted((a, b) => b.stallTorque.sub(a.stallTorque).baseScalar)
    .map((r) => ({
      motor: r.motor.identifier,
      reduction: round(r.ratio.asNumber()),
      stallTorque: out(r.stallTorque, 'N*m'),
    }));

  const link = calculatorLink(intakeCalculator, {
    motor,
    ratio,
    rollerDiameter,
    travelDistance,
    drivetrainSpeed,
    statorCurrentLimit,
  });

  return {
    surfaceSpeed: out(surfaceSpeed, 'ft/s'),
    timeToGoal: out(timeToGoal, 's'),
    recommendedReductionForMotor: round(
      calculateRecommendedRatio(
        motor,
        drivetrainSpeed,
        rollerDiameter,
      ).asNumber(),
    ),
    recommendedRatios,
    link,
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
