import * as z from 'zod';

import { flywheelCalculator } from '~/lib/calculators/flywheel';
import { computeShotResult } from '~/lib/math/ballShot';
import {
  computeFlywheelFeedbackGains,
  computeFlywheelFeedforwardGains,
  FLYWHEEL_SIMULATION_TIMEOUT_SECONDS,
  simulateFlywheelWpilib,
  type WpilibFlywheelSimState,
} from '~/lib/math/flywheel.worker';
import {
  BATTERY_VOLTAGE_FILTER_SECONDS,
  combinedFlywheelMOI,
  diskMOI,
  effectiveFlywheelMOI,
  type GearedWheel,
  maxShooterSpeed,
  sphereMOI,
} from '~/lib/math/flywheelModel';
import { optimizeConfiguration } from '~/lib/math/flywheelOptimizer';
import { calculatorLink, lengthSchema, toMeasurement } from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS, nominalVoltage } from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

const MOTOR_NAMES = ALL_MOTORS.map((m) => m.name);
const CURVE_SAMPLES = 20;
const DECIMALS = 4;

const massSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['lb', 'oz', 'kg', 'g']),
});
const moiSchema = z
  .object({
    value: z.number().finite(),
    unit: z.enum(['lb*in^2', 'kg*m^2']),
  })
  .meta({
    description:
      'Moment of inertia from CAD. Overrides the solid-disk estimate from diameter and weight.',
  });
const speedSchema = z.object({
  value: z.number().finite(),
  unit: z.enum(['ft/s', 'm/s']),
});
const turnsSchema = (description: string) =>
  z.number().positive().default(1).meta({ description });

const wheelSchema = z.object({
  diameter: lengthSchema,
  weight: massSchema,
  moi: moiSchema.optional(),
});

export const flywheelInputSchema = z.object({
  motor: z
    .object({
      name: z.enum(MOTOR_NAMES),
      quantity: z.int().min(1).max(12),
    })
    .default({ name: 'Kraken X60 (FOC)', quantity: 2 })
    .meta({ description: 'Motor model and how many drive the shooter' }),
  reduction: z.number().positive().default(1).meta({
    description:
      'Motor turns per shooter-wheel turn. Above 1 is a reduction, below 1 an overdrive.',
  }),
  targetSpeedRpm: z.number().positive().default(3000).meta({
    description: 'Shooter-wheel speed to spin up to, in rpm',
  }),
  statorLimitAmps: z
    .number()
    .positive()
    .default(80)
    .meta({ description: 'Stator current limit per motor' }),
  supplyLimitAmps: z
    .number()
    .positive()
    .default(60)
    .meta({ description: 'Supply current limit per motor' }),
  supplyVoltage: z.number().positive().default(12.6).meta({
    description: 'Battery voltage at rest, in volts',
  }),
  batteryResistanceOhms: z.number().nonnegative().default(0.015),
  efficiencyPercent: z.number().positive().max(100).default(100).meta({
    description: 'Drivetrain efficiency from motor to shooter wheel',
  }),
  mode: z
    .enum(['single-hooded', 'dual-shooter', 'compound'])
    .default('single-hooded')
    .meta({
      description:
        'single-hooded: one wheel and a hood. dual-shooter: two wheels on opposite sides of the ball. compound: two wheels on the same side.',
    }),
  shooter: wheelSchema
    .default({
      diameter: { value: 4, unit: 'in' },
      weight: { value: 1, unit: 'lb' },
    })
    .meta({ description: 'The wheel that touches the ball' }),
  secondaryShooter: wheelSchema
    .extend({
      shooterTurnsPerSecondaryTurn: turnsSchema(
        'Shooter-wheel turns per secondary-wheel turn',
      ),
    })
    .optional()
    .meta({
      description:
        'Second wheel touching the ball. Required for dual-shooter and compound modes; ignored otherwise.',
    }),
  flywheel: wheelSchema
    .extend({
      shooterTurnsPerFlywheelTurn: turnsSchema(
        'Shooter-wheel turns per flywheel turn',
      ),
    })
    .optional()
    .meta({
      description: 'Extra flywheel mass geared to the shooter, if any',
    }),
  ball: z
    .object({
      diameter: lengthSchema,
      weight: massSchema,
      moi: moiSchema.optional(),
      initialVelocity: speedSchema.optional(),
      initialSpinRpm: z.number().finite().default(0),
    })
    .default({
      diameter: { value: 5, unit: 'in' },
      weight: { value: 0.5, unit: 'lb' },
      initialSpinRpm: 0,
    })
    .meta({
      description:
        'The game piece. MOI defaults to a solid sphere estimate from diameter and weight.',
    }),
  control: z
    .object({
      velocityToleranceRpm: z.number().positive().default(50),
      maxVoltage: z.number().positive().default(12),
      sensorDelayMs: z.number().nonnegative().default(1),
      loopPeriodMs: z.number().positive().default(1),
    })
    .default({
      velocityToleranceRpm: 50,
      maxVoltage: 12,
      sensorDelayMs: 1,
      loopPeriodMs: 1,
    })
    .meta({
      description: 'LQR tuning inputs for the feedback kP',
    }),
  optimize: z.boolean().default(true).meta({
    description:
      'Also search reductions and current limits for the fastest spin-up. Slower; turn off for quick what-ifs.',
  }),
});

type Input = z.output<typeof flywheelInputSchema>;
type Wheel = z.output<typeof wheelSchema>;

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

function wheelMOI(wheel: Wheel, label: string) {
  const moi = wheel.moi
    ? quantity(wheel.moi)
    : diskMOI(quantity(wheel.weight), toMeasurement(wheel.diameter));
  if (!(moi.to('kg*m^2').scalar > 0)) {
    throw new ToolInputError(
      `The ${label} needs a positive weight and diameter, or a positive MOI.`,
    );
  }
  return moi.to('in2*lbs');
}

function positiveLength(length: z.output<typeof lengthSchema>, label: string) {
  if (!(length.value > 0)) {
    throw new ToolInputError(`The ${label} diameter must be positive.`);
  }
  return toMeasurement(length);
}

const finalTime = (states: WpilibFlywheelSimState[]) =>
  new Measurement(states.at(-1)?.timeSeconds ?? 0, 's');

/** Evenly spaced rows, always keeping the last one. */
function downsample<T>(rows: readonly T[], count: number): T[] {
  if (rows.length <= count + 1) return [...rows];
  const step = (rows.length - 1) / count;
  return Array.from(
    { length: count + 1 },
    (_, i) => rows[Math.round(i * step)],
  ).filter((row) => row !== undefined);
}

export async function flywheel(input: Input) {
  const warnings: string[] = [];
  const motor = Motor.fromName(input.motor.name, input.motor.quantity);
  const ratio = toRatio(input.reduction);
  const efficiency = input.efficiencyPercent / 100;
  const statorLimit = new Measurement(input.statorLimitAmps, 'A');
  const supplyLimit = new Measurement(input.supplyLimitAmps, 'A');
  const supplyVoltage = new Measurement(input.supplyVoltage, 'V');
  const batteryResistance = new Measurement(input.batteryResistanceOhms, 'Ohm');
  const targetSpeed = new Measurement(input.targetSpeedRpm, 'rpm');

  const shooterDiameter = positiveLength(input.shooter.diameter, 'shooter');
  const shooterMOI = wheelMOI(input.shooter, 'shooter');
  const ballDiameter = positiveLength(input.ball.diameter, 'ball');
  const ballWeight = quantity(input.ball.weight);
  if (!(ballWeight.to('kg').scalar > 0)) {
    throw new ToolInputError('The ball weight must be positive.');
  }
  const ballMOI = input.ball.moi
    ? quantity(input.ball.moi)
    : sphereMOI(ballWeight, ballDiameter);

  const needsSecondary =
    input.mode === 'dual-shooter' || input.mode === 'compound';
  const secondary = needsSecondary ? input.secondaryShooter : undefined;
  if (needsSecondary && !secondary) {
    throw new ToolInputError(
      `Mode ${input.mode} needs secondaryShooter (diameter, weight, and shooterTurnsPerSecondaryTurn).`,
    );
  }
  const secondaryRatio = secondary
    ? toRatio(secondary.shooterTurnsPerSecondaryTurn)
    : undefined;
  const geared: GearedWheel[] = [];
  if (input.flywheel) {
    geared.push({
      moi: wheelMOI(input.flywheel, 'flywheel'),
      ratio: toRatio(input.flywheel.shooterTurnsPerFlywheelTurn),
    });
  }
  if (secondary && secondaryRatio) {
    geared.push({
      moi: wheelMOI(secondary, 'secondary shooter'),
      ratio: secondaryRatio,
    });
  }
  const combinedMOI = combinedFlywheelMOI(shooterMOI, geared);

  const maxSpeed = maxShooterSpeed(motor, ratio);
  const targetSpeedUsed = Measurement.min(targetSpeed, maxSpeed);
  if (targetSpeedUsed.lt(targetSpeed)) {
    warnings.push(
      `The target is above the shooter free speed (${Math.round(maxSpeed.to('rpm').scalar)} rpm), so the simulation used the free speed. Lower the reduction to go faster.`,
    );
  }

  const simulate = (initialRadPerSec = 0) =>
    simulateFlywheelWpilib(
      motor.toDict(),
      ratio.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      nominalVoltage.toDict(),
      batteryResistance.toDict(),
      supplyVoltage.toDict(),
      combinedMOI.toDict(),
      targetSpeedUsed.toDict(),
      efficiency,
      BATTERY_VOLTAGE_FILTER_SECONDS,
      initialRadPerSec,
    );

  const spinUpStates = await simulate();
  const last = spinUpStates.at(-1);
  if (!last) {
    throw new ToolInputError(
      'The simulation could not run; check for zero motors, MOI, voltage, or target speed.',
    );
  }
  if (!last.success) {
    warnings.push(
      `The shooter did not reach the target within ${FLYWHEEL_SIMULATION_TIMEOUT_SECONDS} s. Try higher current limits, a lower target, a different reduction, or more motors.`,
    );
  }

  const shot = computeShotResult({
    mode: input.mode,
    flywheelOmega: targetSpeedUsed,
    shooterRadius: shooterDiameter.div(2),
    combinedMOI,
    ballMass: ballWeight,
    ballRadius: ballDiameter.div(2),
    ballMOI,
    ballInitialVelocity: input.ball.initialVelocity
      ? quantity(input.ball.initialVelocity)
      : new Measurement(0, 'ft/s'),
    ballInitialSpin: new Measurement(input.ball.initialSpinRpm, 'rpm'),
    secondaryRadius: secondary
      ? positiveLength(secondary.diameter, 'secondary shooter').div(2)
      : undefined,
    secondaryToShooterRatio: secondaryRatio?.inverse().asNumber(),
  });
  const recoveryStates = await simulate(shot.postShotOmega.to('rad/s').scalar);

  const [feedforward, feedback, optimization] = await Promise.all([
    computeFlywheelFeedforwardGains(
      motor.toDict(),
      ratio.toDict(),
      combinedMOI.toDict(),
      efficiency,
    ),
    computeFlywheelFeedbackGains(
      motor.toDict(),
      ratio.toDict(),
      combinedMOI.toDict(),
      efficiency,
      new Measurement(input.control.velocityToleranceRpm, 'rpm').toDict(),
      new Measurement(input.control.maxVoltage, 'V').toDict(),
      new Measurement(input.control.loopPeriodMs, 'ms').toDict(),
      new Measurement(input.control.sensorDelayMs, 'ms').toDict(),
    ),
    input.optimize
      ? optimizeConfiguration(
          motor.toDict(),
          combinedMOI.toDict(),
          targetSpeed.toDict(),
          nominalVoltage.toDict(),
          batteryResistance.toDict(),
          supplyVoltage.toDict(),
          input.statorLimitAmps,
          input.supplyLimitAmps,
          efficiency,
          BATTERY_VOLTAGE_FILTER_SECONDS,
        )
      : null,
  ]);
  const recommended = optimization?.recommended ?? null;

  // Params left out keep the page's defaults.
  const link = calculatorLink(flywheelCalculator, {
    motor,
    ratio,
    statorLimit,
    supplyLimit,
    supplyVoltage,
    batteryResistance,
    efficiency: input.efficiencyPercent,
    shooterTargetSpeed: targetSpeed,
    shooterMode: input.mode,
    shooterDiameter,
    shooterWeight: quantity(input.shooter.weight),
    useCustomShooterMoi: input.shooter.moi !== undefined,
    ...(input.shooter.moi && { customShooterMoi: shooterMOI }),
    flywheelEnabled: input.flywheel !== undefined,
    ...(input.flywheel && {
      flywheelDiameter: toMeasurement(input.flywheel.diameter),
      flywheelWeight: quantity(input.flywheel.weight),
      useCustomFlywheelMoi: input.flywheel.moi !== undefined,
      ...(input.flywheel.moi && {
        customFlywheelMoi: quantity(input.flywheel.moi),
      }),
      flywheelToShooterRatio: toRatio(
        input.flywheel.shooterTurnsPerFlywheelTurn,
      ),
    }),
    ...(secondary && {
      secondaryShooterDiameter: toMeasurement(secondary.diameter),
      secondaryShooterWeight: quantity(secondary.weight),
      useCustomSecondaryShooterMoi: secondary.moi !== undefined,
      ...(secondary.moi && {
        customSecondaryShooterMoi: quantity(secondary.moi),
      }),
      secondaryShooterToShooterRatio: secondaryRatio,
    }),
    projectileDiameter: ballDiameter,
    projectileWeight: ballWeight,
    useCustomBallMoi: input.ball.moi !== undefined,
    ...(input.ball.moi && { customBallMoi: ballMOI }),
    ...(input.ball.initialVelocity && {
      ballInitialVelocity: quantity(input.ball.initialVelocity),
    }),
    ballInitialSpin: new Measurement(input.ball.initialSpinRpm, 'rpm'),
    qVelocity: new Measurement(input.control.velocityToleranceRpm, 'rpm'),
    rVolts: new Measurement(input.control.maxVoltage, 'V'),
    sensorDelay: new Measurement(input.control.sensorDelayMs, 'ms'),
    feedbackDt: new Measurement(input.control.loopPeriodMs, 'ms'),
  });

  return {
    maxShooterSpeed: out(maxSpeed, 'rpm'),
    targetSpeedUsed: out(targetSpeedUsed, 'rpm'),
    spinUp: {
      time: out(finalTime(spinUpStates), 's'),
      reachedTarget: last.success,
      samples: downsample(spinUpStates, CURVE_SAMPLES).map((s) => ({
        time: round(s.timeSeconds),
        speedRpm: round((s.angularVelocityRadPerSec * 60) / (2 * Math.PI)),
        statorCurrentAmps: round(s.statorCurrentDrawAmps),
        supplyCurrentAmps: round(s.supplyCurrentDrawAmps),
        batteryVoltage: round(s.batteryVoltageVolts),
      })),
    },
    recoveryTime: out(finalTime(recoveryStates), 's'),
    combinedMoi: out(combinedMOI, 'in2*lbs'),
    effectiveMoi: out(effectiveFlywheelMOI(combinedMOI, ratio), 'in2*lbs'),
    feedforward: {
      kV: out(new Measurement(feedforward.kV, 'V*s/rad'), 'V*s/rad'),
      kA: out(new Measurement(feedforward.kA, 'V*s^2/rad'), 'V*s^2/rad'),
    },
    feedbackKP: out(new Measurement(feedback.kP, 'V*s/rad'), 'V*s/rad'),
    shot: {
      exitVelocity: out(shot.exitVelocity, 'ft/s'),
      spinRate: out(shot.exitSpinRate, 'rpm'),
      energyToBall: out(shot.ballKineticEnergy, 'J'),
      speedDrop: out(targetSpeedUsed.sub(shot.postShotOmega.to('rpm')), 'rpm'),
      postShotSpeed: out(shot.postShotOmega, 'rpm'),
    },
    optimization: recommended && {
      reduction: round(recommended.optimalRatio),
      statorLimitAmps: recommended.statorLimitAmps,
      supplyLimitAmps: recommended.supplyLimitAmps,
      spinUpTime: out(new Measurement(recommended.timeToGoalSeconds, 's'), 's'),
      peakSupplyCurrentAmps: round(recommended.peakCurrentAmps),
      energyJoules: round(recommended.energyJoules),
    },
    warnings,
    link,
  };
}
export const flywheelTool = defineCalculatorTool({
  calculator: flywheelCalculator,
  title: 'Flywheel calculator',
  description:
    'Simulates a shooter flywheel with WPILib: spin-up and recovery time, max speed, feedforward and feedback gains, ball exit velocity and spin, and the fastest reduction and current limits.',
  examples: [
    'How long will two Kraken X60s at 1:1 take to spin a 4 in, 1 lb shooter wheel to 4000 rpm?',
    'What exit velocity and spin does a 5 in, 0.5 lb ball get from a hooded 4 in shooter at 3500 rpm, and how much speed does the wheel lose?',
    'Pick the reduction and current limits that spin up my dual-wheel shooter fastest on two NEO Vortexes, and give me kV and kP.',
  ],
  inputSchema: flywheelInputSchema,
  run: flywheel,
});
