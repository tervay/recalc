import * as z from 'zod';

import { linearCalculator, zSpoolTypeSchema } from '~/lib/calculators/linear';
import {
  BATTERY_VOLTAGE_FILTER_SECONDS,
  calculateGuessedLimits,
  calculateStallLoad,
  carriageSpoolDiameter,
  inclinedStallLoad,
} from '~/lib/math/linear';
import {
  computeElevatorFeedbackGains,
  computeElevatorFeedforwardGains,
  ELEVATOR_SIM_MAX_SECONDS,
  simulateElevatorWpilib,
} from '~/lib/math/linear.worker';
import {
  calculatorLink,
  downsample,
  lengthSchema,
  motorDefault,
  quantityDefault,
  teethSchema,
  toMeasurement,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS } from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { spoolPitchDiameter } from '~/lib/spoolPitchDiameter';
import { zBeltProfileSchema } from '~/lib/types/pulleys';
import { zChainTypeSchema } from '~/lib/types/sprockets';

const MOTOR_NAMES = ALL_MOTORS.map((m) => m.name);
const CURVE_SAMPLES = 20;
const DECIMALS = 4;
const PAGE = linearCalculator.params;
// Not exposed: agents rarely know their encoder noise.
const KALMAN = {
  position: PAGE.kalmanFilterPositionStdDev.defaultValue,
  velocity: PAGE.kalmanFilterVelocityStdDev.defaultValue,
  encoderPosition: PAGE.kalmanFilterEncoderPositionStdDev.defaultValue,
};

const pageSpoolType = zSpoolTypeSchema.parse(PAGE.spoolType.defaultValue);
const PAGE_SPOOL =
  pageSpoolType === 'custom'
    ? {
        type: pageSpoolType,
        diameter: quantityDefault(PAGE.spoolDiameter.defaultValue, 'in'),
      }
    : { type: pageSpoolType, teeth: PAGE.spoolTeeth.defaultValue };

const massSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['lb', 'oz', 'kg', 'g']),
});
const speedSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['in/s', 'ft/s', 'm/s']),
});
const accelerationSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['in/s^2', 'ft/s^2', 'm/s^2']),
});

const spoolSchema = z
  .discriminatedUnion('type', [
    z.object({ type: z.literal('custom'), diameter: lengthSchema }),
    z.object({
      type: z.union([zBeltProfileSchema, zChainTypeSchema]),
      teeth: teethSchema('Pulley or sprocket tooth count'),
    }),
  ])
  .default(PAGE_SPOOL)
  .meta({
    description:
      'The drum, pulley, or sprocket that pulls the carriage. custom takes a diameter; GT2, HTD, RT25, #25, and #35 take a tooth count and use its pitch diameter.',
  });

export const linearInputSchema = z.object({
  motor: z
    .object({
      name: z.enum(MOTOR_NAMES),
      quantity: z.int().min(1).max(12),
    })
    .default(motorDefault(PAGE.motor.defaultValue))
    .meta({ description: 'Motor model and how many drive the mechanism' }),
  reduction: z
    .number()
    .positive()
    .default(PAGE.ratio.defaultValue.asNumber())
    .meta({
      description:
        'Motor turns per spool turn. Above 1 is a reduction, below 1 an overdrive.',
    }),
  spool: spoolSchema,
  cascade: z.boolean().default(PAGE.cascade.defaultValue).meta({
    description:
      'Two-stage cascade elevator: the carriage moves twice as far and twice as fast as the driven first stage. Load and outputs are for the carriage. Stage weight, three-stage cascades, and continuous rigging are not modeled.',
  }),
  load: massSchema
    .default(quantityDefault(PAGE.load.defaultValue, 'lb'))
    .meta({ description: 'Mass of the carriage and everything it carries' }),
  travelDistance: lengthSchema
    .default(quantityDefault(PAGE.travelDistance.defaultValue, 'in'))
    .meta({ description: 'How far the carriage moves' }),
  angleDegrees: z
    .number()
    .finite()
    .default(PAGE.angle.defaultValue.to('deg').scalar)
    .meta({
      description:
        'Angle of travel from horizontal: 90 is a vertical elevator, 0 a horizontal slide.',
    }),
  efficiencyPercent: z
    .number()
    .positive()
    .max(100)
    .default(PAGE.efficiency.defaultValue)
    .meta({
      description: 'Drivetrain efficiency from motor to carriage',
    }),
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
  supplyVoltage: z
    .number()
    .positive()
    .default(PAGE.supplyVoltage.defaultValue.to('V').scalar)
    .meta({
      description: 'Battery voltage, in volts',
    }),
  batteryResistanceOhms: z
    .number()
    .nonnegative()
    .default(PAGE.batteryResistance.defaultValue.to('Ohm').scalar),
  maxVelocity: speedSchema.optional().meta({
    description:
      'Trapezoidal profile cruise velocity. Omit to use the fastest the motor can track.',
  }),
  maxAcceleration: accelerationSchema.optional().meta({
    description:
      'Trapezoidal profile acceleration. Omit to use the fastest the motor can track.',
  }),
  control: z
    .object({
      positionToleranceM: z
        .number()
        .positive()
        .default(PAGE.qPosition.defaultValue.to('m').scalar),
      velocityToleranceMps: z
        .number()
        .positive()
        .default(PAGE.qVelocity.defaultValue.to('m/s').scalar),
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
    .meta({
      description:
        'LQR tuning inputs for the feedback kP and kD, also used by the simulated controller',
    }),
});

type Input = z.output<typeof linearInputSchema>;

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

const quantity = ({ value, unit }: { value: number; unit: string }) =>
  new Measurement(value, unit);

const toRatio = (turns: number) =>
  turns >= 1
    ? new Ratio(turns, RatioType.REDUCTION)
    : new Ratio(1 / turns, RatioType.STEP_UP);

function tooFastWarning(
  label: string,
  requested: Measurement,
  achievable: Measurement,
  unit: string,
) {
  return requested.to(unit).scalar > achievable.to(unit).scalar
    ? `The custom maximum ${label} is higher than the system can achieve with the current motor, gearing, load, and limits. Achievable limit: ${round(achievable.to(unit).scalar)} ${unit}.`
    : null;
}

export async function linear(input: Input) {
  const warnings: string[] = [];
  const motor = Motor.fromName(input.motor.name, input.motor.quantity);
  const ratio = toRatio(input.reduction);
  const efficiency = input.efficiencyPercent;
  const statorLimit = new Measurement(input.statorLimitAmps, 'A');
  const supplyLimit = new Measurement(input.supplyLimitAmps, 'A');
  const supplyVoltage = new Measurement(input.supplyVoltage, 'V');
  const batteryResistance = new Measurement(input.batteryResistanceOhms, 'Ohm');
  const angle = new Measurement(input.angleDegrees, 'deg');
  const rVolts = new Measurement(input.control.maxVoltage, 'V');
  const qPosition = new Measurement(input.control.positionToleranceM, 'm');
  const qVelocity = new Measurement(input.control.velocityToleranceMps, 'm/s');
  const sensorDelay = new Measurement(input.control.sensorDelayMs, 'ms');
  const feedbackDt = new Measurement(input.control.loopPeriodMs, 'ms');

  const load = quantity(input.load);
  if (!(load.to('kg').scalar > 0)) {
    throw new ToolInputError('The load must be positive.');
  }
  const travelDistance = toMeasurement(input.travelDistance);
  if (!(travelDistance.to('m').scalar > 0)) {
    throw new ToolInputError('The travel distance must be positive.');
  }
  const spoolDiameter =
    input.spool.type === 'custom'
      ? toMeasurement(input.spool.diameter)
      : spoolPitchDiameter(input.spool.type, input.spool.teeth);
  if (!(spoolDiameter.to('m').scalar > 0)) {
    throw new ToolInputError('The spool diameter must be positive.');
  }
  const drivenSpoolDiameter = carriageSpoolDiameter(
    spoolDiameter,
    input.cascade,
  );

  const limits = calculateGuessedLimits(
    motor,
    ratio,
    load,
    drivenSpoolDiameter,
    statorLimit,
    supplyLimit,
    supplyVoltage,
    angle,
    efficiency,
    rVolts,
    travelDistance,
  );
  const maxVelocity = input.maxVelocity
    ? quantity(input.maxVelocity)
    : limits.v_max_guessed;
  const maxAcceleration = input.maxAcceleration
    ? quantity(input.maxAcceleration)
    : limits.a_max_guessed;
  for (const warning of [
    input.maxVelocity &&
      tooFastWarning('velocity', maxVelocity, limits.v_max_achievable, 'in/s'),
    input.maxAcceleration &&
      tooFastWarning(
        'acceleration',
        maxAcceleration,
        limits.a_max_achievable,
        'in/s^2',
      ),
  ]) {
    if (warning) warnings.push(warning);
  }

  const stallLoad = inclinedStallLoad(
    calculateStallLoad(
      motor,
      statorLimit,
      drivenSpoolDiameter,
      ratio,
      efficiency,
      supplyVoltage,
    ),
    angle,
  );

  const common = {
    motorDict: motor.toDict(),
    ratio: ratio.toDict(),
    load: load.toDict(),
    spoolDiameter: drivenSpoolDiameter.toDict(),
    efficiency: efficiency / 100,
  };
  const [states, feedforward, feedback] = await Promise.all([
    simulateElevatorWpilib({
      ...common,
      travelDistance: travelDistance.toDict(),
      statorLimitDict: statorLimit.toDict(),
      supplyLimitDict: supplyLimit.toDict(),
      batteryResistance: batteryResistance.toDict(),
      batteryVoltage: supplyVoltage.toDict(),
      angle: angle.toDict(),
      batteryVoltageFilterTimeConstantSeconds: BATTERY_VOLTAGE_FILTER_SECONDS,
      maxVelocityDict: maxVelocity.toDict(),
      maxAccelerationDict: maxAcceleration.toDict(),
      qPositionMeters: qPosition.to('m').scalar,
      qVelocityMPS: qVelocity.to('m/s').scalar,
      rVolts: rVolts.to('V').scalar,
      sensorDelaySeconds: sensorDelay.to('s').scalar,
      controlPeriodSeconds: feedbackDt.to('s').scalar,
      kalmanFilterPositionStdDev: KALMAN.position.toDict(),
      kalmanFilterVelocityStdDev: KALMAN.velocity.toDict(),
      kalmanFilterEncoderPositionStdDev: KALMAN.encoderPosition.toDict(),
    }),
    computeElevatorFeedforwardGains({ ...common, angle: angle.toDict() }),
    computeElevatorFeedbackGains({
      ...common,
      qPosition: qPosition.toDict(),
      qVelocity: qVelocity.toDict(),
      rVolts: rVolts.toDict(),
      feedbackDt: feedbackDt.toDict(),
      sensorDelay: sensorDelay.toDict(),
    }),
  ]);

  const last = states.at(-1);
  if (!last) {
    throw new ToolInputError(
      'The simulation could not run; check for zero motors, load, voltage, or travel.',
    );
  }
  if (!last.success) {
    warnings.push(
      `The carriage did not reach the goal and settle within ${ELEVATOR_SIM_MAX_SECONDS} s. Try a higher reduction, higher current limits, more motors, or a lighter load.`,
    );
  }

  // Params left out keep the page's defaults.
  const link = calculatorLink(linearCalculator, {
    motor,
    ratio,
    load,
    travelDistance,
    ...(input.spool.type === 'custom'
      ? { spoolType: 'custom', spoolDiameter }
      : { spoolType: input.spool.type, spoolTeeth: input.spool.teeth }),
    cascade: input.cascade,
    efficiency,
    statorLimit,
    supplyLimit,
    supplyVoltage,
    angle,
    batteryResistance,
    enableCustomMaxVelocity: input.maxVelocity !== undefined,
    ...(input.maxVelocity && { maxVelocity }),
    enableCustomMaxAcceleration: input.maxAcceleration !== undefined,
    ...(input.maxAcceleration && { maxAcceleration }),
    qPosition,
    qVelocity,
    rVolts,
    sensorDelay,
    feedbackDt,
  });

  return {
    timeToGoal: out(new Measurement(last.timeToGoalSeconds, 's'), 's'),
    reachedGoal: last.success,
    endError: out(
      travelDistance.sub(new Measurement(last.positionMeters, 'm')),
      'in',
    ),
    stallLoad: stallLoad && out(stallLoad, 'lb'),
    spoolDiameter: out(spoolDiameter, 'in'),
    guessedLimits: {
      maxVelocity: out(limits.v_max_guessed, 'in/s'),
      maxAcceleration: out(limits.a_max_guessed, 'in/s^2'),
    },
    achievableLimits: {
      maxVelocity: out(limits.v_max_achievable, 'in/s'),
      maxAcceleration: out(limits.a_max_achievable, 'in/s^2'),
    },
    profileLimitsUsed: {
      maxVelocity: out(maxVelocity, 'in/s'),
      maxAcceleration: out(maxAcceleration, 'in/s^2'),
    },
    feedforward: {
      kV: out(new Measurement(feedforward.kV, 'V*s/m'), 'V*s/m'),
      kA: out(new Measurement(feedforward.kA, 'V*s^2/m'), 'V*s^2/m'),
      kG: out(new Measurement(feedforward.kG, 'V'), 'V'),
    },
    feedback: {
      kP: out(new Measurement(feedback.kP, 'V/m'), 'V/m'),
      kD: out(new Measurement(feedback.kD, 'V*s/m'), 'V*s/m'),
    },
    samples: downsample(states, CURVE_SAMPLES).map((s) => ({
      time: round(s.timeSeconds),
      positionIn: round(new Measurement(s.positionMeters, 'm').to('in').scalar),
      velocityInPerSec: round(
        new Measurement(s.velocityMetersPerSecond, 'm/s').to('in/s').scalar,
      ),
      appliedVoltage: round(s.motorAppliedVoltageVolts),
      statorCurrentAmps: round(s.statorCurrentDrawAmps),
      supplyCurrentAmps: round(s.supplyCurrentDrawAmps),
      batteryVoltage: round(s.batteryVoltageVolts),
    })),
    warnings,
    link,
  };
}

export const linearTool = defineCalculatorTool({
  calculator: linearCalculator,
  title: 'Linear mechanism calculator',
  description:
    'Simulates an elevator or linear slide with WPILib: time to travel, stall load, the profile velocity and acceleration the motor can track, feedforward (kV, kA, kG) and feedback (kP, kD) gains, and the position and current curve. Supports belt, chain, or custom spools and two-stage cascades.',
  examples: [
    'How long does a 15 lb two-stage cascade elevator on two Kraken X60s at 9:1 with a 1.5 in spool take to travel 50 in?',
    'What kG, kV, and kP should I use for a 10 lb elevator on a 22T HTD pulley with one NEO Vortex at 5:1?',
    'How much can a single Kraken X60 at 12:1 on a 1.25 in spool hold up at an 80 A stator limit, and what about at 40 A?',
  ],
  inputSchema: linearInputSchema,
  run: linear,
});
