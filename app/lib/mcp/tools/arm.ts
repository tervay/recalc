import * as z from 'zod';

import { armCalculator } from '~/lib/calculators/arm';
import {
  ARM_SIMULATION_TIMEOUT_SECONDS,
  computeArmFeedbackGains,
  computeArmFeedforwardGains,
  simulateArmWpilib,
  type WpilibArmSimState,
} from '~/lib/math/arm.worker';
import {
  calculatorLink,
  downsample,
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
const CURVE_SAMPLES = 20;
const DECIMALS = 4;
const PAGE = armCalculator.params;
// The page passes the same constant to the simulation.
const BATTERY_VOLTAGE_FILTER_SECONDS = 0.1;

const massSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['lb', 'oz', 'kg', 'g']),
});

const degrees = (m: Measurement) => m.to('deg').scalar;

export const armInputSchema = z.object({
  motor: z
    .object({
      name: z.enum(MOTOR_NAMES),
      quantity: z.int().min(1).max(12),
    })
    .default(motorDefault(PAGE.motor.defaultValue))
    .meta({ description: 'Motor model and how many drive the arm' }),
  reduction: z
    .number()
    .positive()
    .default(PAGE.ratio.defaultValue.asNumber())
    .meta({
      description:
        'Motor turns per arm turn. Above 1 is a reduction, below 1 an overdrive.',
    }),
  armLength: lengthSchema
    .default(quantityDefault(PAGE.armLength.defaultValue, 'in'))
    .meta({
      description:
        'Distance from the pivot to the load. The load is modeled as a point mass here.',
    }),
  load: massSchema.default(quantityDefault(PAGE.load.defaultValue, 'lb')).meta({
    description:
      'Mass at the end of the arm. Moment of inertia is load times arm length squared; the arm structure itself is not modeled separately.',
  }),
  minAngleDegrees: z
    .number()
    .finite()
    .default(degrees(PAGE.minAngle.defaultValue))
    .meta({
      description:
        'Lower end of travel, in degrees from horizontal (0 is horizontal, 90 straight up). The up move starts here.',
    }),
  maxAngleDegrees: z
    .number()
    .finite()
    .default(degrees(PAGE.maxAngle.defaultValue))
    .meta({
      description:
        'Upper end of travel, in degrees from horizontal. The down move starts here.',
    }),
  efficiencyPercent: z
    .number()
    .positive()
    .max(100)
    .default(PAGE.efficiency.defaultValue)
    .meta({ description: 'Drivetrain efficiency from motor to arm' }),
  statorLimitAmps: z
    .number()
    .positive()
    .default(PAGE.statorLimit.defaultValue.to('A').scalar)
    .meta({ description: 'Stator current limit per motor' }),
  supplyLimitAmps: z
    .number()
    .positive()
    .default(PAGE.supplyLimit.defaultValue.to('A').scalar)
    .meta({ description: 'Supply current limit per motor' }),
  statorVoltage: z
    .number()
    .positive()
    .default(PAGE.statorVoltage.defaultValue.to('V').scalar)
    .meta({
      description: 'Voltage the motor controller commands during the move',
    }),
  supplyVoltage: z
    .number()
    .positive()
    .default(PAGE.supplyVoltage.defaultValue.to('V').scalar)
    .meta({ description: 'Battery voltage, in volts' }),
  batteryResistanceOhms: z
    .number()
    .nonnegative()
    .default(PAGE.batteryResistance.defaultValue.to('Ohm').scalar),
  control: z
    .object({
      positionToleranceDeg: z
        .number()
        .positive()
        .default(degrees(PAGE.qPosition.defaultValue)),
      velocityToleranceDegPerSec: z
        .number()
        .positive()
        .default(PAGE.qVelocity.defaultValue.to('deg/s').scalar),
      maxVoltage: z
        .number()
        .positive()
        .default(PAGE.rVolts.defaultValue.to('V').scalar),
      sensorDelayMs: z
        .number()
        .nonnegative()
        .default(PAGE.sensorDelay.defaultValue.to('ms').scalar),
      loopPeriodMs: z
        .number()
        .positive()
        .default(PAGE.feedbackDt.defaultValue.to('ms').scalar),
    })
    // Parse {} so the field defaults above fill in.
    .prefault({})
    .meta({ description: 'LQR tuning inputs for the feedback kP and kD' }),
});

type Input = z.output<typeof armInputSchema>;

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

function summarize(states: WpilibArmSimState[]) {
  const last = states.at(-1);
  if (!last) {
    throw new ToolInputError(
      'The simulation could not run; check for zero motors, load, length, or voltage.',
    );
  }
  return {
    timeToGoal: out(new Measurement(last.timeSeconds, 's'), 's'),
    reachedGoal: last.success,
    samples: downsample(states, CURVE_SAMPLES).map((s) => ({
      time: round(s.timeSeconds),
      angleDeg: round(new Measurement(s.angleRadians, 'rad').to('deg').scalar),
      velocityDegPerSec: round(
        new Measurement(s.angularVelocityRadPerSec, 'rad/s').to('deg/s').scalar,
      ),
      motorRpm: round(s.motorRpm),
      appliedVoltage: round(s.motorAppliedVoltageVolts),
      statorCurrentAmps: round(s.statorCurrentDrawAmps),
      supplyCurrentAmps: round(s.supplyCurrentDrawAmps),
      batteryVoltage: round(s.batteryVoltageVolts),
    })),
  };
}

export async function arm(input: Input) {
  const motor = Motor.fromName(input.motor.name, input.motor.quantity);
  const ratio = toRatio(input.reduction);
  const efficiency = input.efficiencyPercent;
  const statorLimit = new Measurement(input.statorLimitAmps, 'A');
  const supplyLimit = new Measurement(input.supplyLimitAmps, 'A');
  const statorVoltage = new Measurement(input.statorVoltage, 'V');
  const supplyVoltage = new Measurement(input.supplyVoltage, 'V');
  const batteryResistance = new Measurement(input.batteryResistanceOhms, 'Ohm');
  const minAngle = new Measurement(input.minAngleDegrees, 'deg');
  const maxAngle = new Measurement(input.maxAngleDegrees, 'deg');
  const qPosition = new Measurement(input.control.positionToleranceDeg, 'deg');
  const qVelocity = new Measurement(
    input.control.velocityToleranceDegPerSec,
    'deg/s',
  );
  const rVolts = new Measurement(input.control.maxVoltage, 'V');
  const sensorDelay = new Measurement(input.control.sensorDelayMs, 'ms');
  const feedbackDt = new Measurement(input.control.loopPeriodMs, 'ms');

  const load = new Measurement(input.load.value, input.load.unit);
  if (!(load.to('kg').scalar > 0)) {
    throw new ToolInputError('The load must be positive.');
  }
  const armLength = toMeasurement(input.armLength);
  if (!(armLength.to('m').scalar > 0)) {
    throw new ToolInputError('The arm length must be positive.');
  }
  if (!(input.maxAngleDegrees > input.minAngleDegrees)) {
    throw new ToolInputError('The max angle must be above the min angle.');
  }

  const momentOfInertia = load.mul(armLength.mul(armLength));
  const simulate = (start: Measurement, direction: 'up' | 'down') =>
    simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      start.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      direction,
      efficiency / 100,
      BATTERY_VOLTAGE_FILTER_SECONDS,
    );

  const [upStates, downStates, feedforward, feedback] = await Promise.all([
    simulate(minAngle, 'up'),
    simulate(maxAngle, 'down'),
    computeArmFeedforwardGains(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      efficiency / 100,
      load.toDict(),
      armLength.toDict(),
    ),
    computeArmFeedbackGains(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      efficiency / 100,
      qPosition.toDict(),
      qVelocity.toDict(),
      rVolts.toDict(),
      feedbackDt.toDict(),
      sensorDelay.toDict(),
    ),
  ]);

  const up = summarize(upStates);
  const down = summarize(downStates);
  const warnings: string[] = [];
  if (!up.reachedGoal || !down.reachedGoal) {
    warnings.push(
      `The arm did not reach its goal angle within ${ARM_SIMULATION_TIMEOUT_SECONDS} s. Try a higher reduction, higher current limits, more motors, or a lighter load.`,
    );
  }

  const link = calculatorLink(armCalculator, {
    motor,
    ratio,
    armLength,
    load,
    minAngle,
    maxAngle,
    efficiency,
    statorLimit,
    supplyLimit,
    statorVoltage,
    supplyVoltage,
    batteryResistance,
    qPosition,
    qVelocity,
    rVolts,
    sensorDelay,
    feedbackDt,
  });

  return {
    up,
    down,
    feedforward: {
      kV: out(new Measurement(feedforward.kV, 'V*s/rad'), 'V*s/rad'),
      kA: out(new Measurement(feedforward.kA, 'V*s^2/rad'), 'V*s^2/rad'),
      kG: out(new Measurement(feedforward.kG, 'V'), 'V'),
    },
    feedback: {
      kP: out(new Measurement(feedback.kP, 'V/rad'), 'V/rad'),
      kD: out(new Measurement(feedback.kD, 'V*s/rad'), 'V*s/rad'),
    },
    warnings,
    link,
  };
}

export const armTool = defineCalculatorTool({
  calculator: armCalculator,
  title: 'Arm calculator',
  description:
    'Simulates a single-jointed arm with WPILib: time to swing up and down between two angles, feedforward (kV, kA, kG) and feedback (kP, kD) gains in radians, and the angle and current curve for each move. Treats the load as a point mass at the end of the arm.',
  examples: [
    'How long does a 24 in arm with a 6 lb load take to swing from 0 to 110 degrees on one Kraken X60 at 60:1?',
    'What kG, kV, and kP should I use for a 30 in arm carrying 8 lb on two NEOs at 80:1?',
    'Does a 4 lb arm 20 in long reach 90 degrees faster at 50:1 or 100:1 on a Kraken X44 with a 40 A stator limit?',
  ],
  inputSchema: armInputSchema,
  run: arm,
});
