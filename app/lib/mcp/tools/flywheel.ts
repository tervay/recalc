import type * as z from 'zod';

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
import {
  calculatorLink,
  calculatorSchema,
  downsample,
  out,
  round,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import { nominalVoltage } from '~/lib/models/Motor';

const CURVE_SAMPLES = 20;
const OUT = flywheelCalculator.outputs;

export const flywheelInputSchema = calculatorSchema(flywheelCalculator);

type Input = z.output<typeof flywheelInputSchema>;

/** The custom MOI if chosen, else a solid disk of this weight and diameter. */
const wheelMOI = (
  useCustom: boolean,
  custom: Measurement,
  weight: Measurement,
  diameter: Measurement,
) => (useCustom ? custom : diskMOI(weight, diameter)).to(OUT.effectiveMoi.unit);

const finalTime = (states: WpilibFlywheelSimState[]) =>
  states.at(-1)?.timeSeconds ?? 0;

export async function flywheel(input: Input) {
  const warnings: string[] = [];
  const { motor, ratio, shooterMode } = input;
  const efficiency = input.efficiency / 100;
  const targetSpeed = input.shooterTargetSpeed;

  const shooterMOI = wheelMOI(
    input.useCustomShooterMoi,
    input.customShooterMoi,
    input.shooterWeight,
    input.shooterDiameter,
  );
  const ballMOI = input.useCustomBallMoi
    ? input.customBallMoi
    : sphereMOI(input.projectileWeight, input.projectileDiameter);

  const hasSecondary =
    shooterMode === 'dual-shooter' || shooterMode === 'compound';
  const geared: GearedWheel[] = [];
  if (input.flywheelEnabled) {
    geared.push({
      moi: wheelMOI(
        input.useCustomFlywheelMoi,
        input.customFlywheelMoi,
        input.flywheelWeight,
        input.flywheelDiameter,
      ),
      ratio: input.flywheelToShooterRatio,
    });
  }
  if (hasSecondary) {
    geared.push({
      moi: wheelMOI(
        input.useCustomSecondaryShooterMoi,
        input.customSecondaryShooterMoi,
        input.secondaryShooterWeight,
        input.secondaryShooterDiameter,
      ),
      ratio: input.secondaryShooterToShooterRatio,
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
      input.statorLimit.toDict(),
      input.supplyLimit.toDict(),
      nominalVoltage.toDict(),
      input.batteryResistance.toDict(),
      input.supplyVoltage.toDict(),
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
    mode: shooterMode,
    flywheelOmega: targetSpeedUsed,
    shooterRadius: input.shooterDiameter.div(2),
    combinedMOI,
    ballMass: input.projectileWeight,
    ballRadius: input.projectileDiameter.div(2),
    ballMOI,
    ballInitialVelocity: input.ballInitialVelocity,
    ballInitialSpin: input.ballInitialSpin,
    secondaryRadius: hasSecondary
      ? input.secondaryShooterDiameter.div(2)
      : undefined,
    secondaryToShooterRatio: hasSecondary
      ? input.secondaryShooterToShooterRatio.inverse().asNumber()
      : undefined,
  });
  const recoveryStates = await simulate(shot.postShotOmega.to('rad/s').scalar);

  const [feedforward, feedback] = await Promise.all([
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
      input.qVelocity.toDict(),
      input.rVolts.toDict(),
      input.feedbackDt.toDict(),
      input.sensorDelay.toDict(),
    ),
  ]);

  const rpm = OUT.postShotSpeed.unit;
  return {
    maxShooterSpeed: out(maxSpeed, OUT.maxAchievableShooterRpm.unit),
    targetSpeedUsed: out(targetSpeedUsed, rpm),
    spinUp: {
      time: out(finalTime(spinUpStates), OUT.spinupTime.unit),
      reachedTarget: last.success,
      samples: downsample(spinUpStates, CURVE_SAMPLES).map((s) => ({
        time: round(s.timeSeconds),
        speedRpm: round((s.angularVelocityRadPerSec * 60) / (2 * Math.PI)),
        statorCurrentAmps: round(s.statorCurrentDrawAmps),
        supplyCurrentAmps: round(s.supplyCurrentDrawAmps),
        batteryVoltage: round(s.batteryVoltageVolts),
      })),
    },
    recoveryTime: out(finalTime(recoveryStates), OUT.recoveryTime.unit),
    combinedMoi: out(combinedMOI, OUT.effectiveMoi.unit),
    effectiveMoi: out(
      effectiveFlywheelMOI(combinedMOI, ratio),
      OUT.effectiveMoi.unit,
    ),
    feedforward: {
      kV: out(feedforward.kV, OUT.kV.unit),
      kA: out(feedforward.kA, OUT.kA.unit),
    },
    feedbackKP: out(feedback.kP, OUT.feedbackKP.unit),
    shot: {
      exitVelocity: out(shot.exitVelocity, OUT.ballExitVelocity.unit),
      spinRate: out(shot.exitSpinRate, OUT.ballSpinRate.unit),
      energyToBall: out(shot.ballKineticEnergy, OUT.energyToBall.unit),
      speedDrop: out(
        targetSpeedUsed.sub(shot.postShotOmega.to(rpm)),
        OUT.speedDrop.unit,
      ),
      postShotSpeed: out(shot.postShotOmega, rpm),
    },
    warnings,
    link: calculatorLink(flywheelCalculator, input),
  };
}

export const flywheelTool = defineCalculatorTool({
  calculator: flywheelCalculator,
  title: 'Flywheel calculator',
  description:
    'Simulates a shooter flywheel with WPILib: spin-up and recovery time, max speed, feedforward and feedback gains, and ball exit velocity and spin.',
  examples: [
    'How long will two Kraken X60s at 1:1 take to spin a 4 in, 1 lb shooter wheel to 4000 rpm?',
    'What exit velocity and spin does a 5 in, 0.5 lb ball get from a hooded 4 in shooter at 3500 rpm, and how much speed does the wheel lose?',
    'Compare spin-up time for my dual-wheel shooter on two NEO Vortexes at 1:1 versus 1.5:1, and give me kV and kP for the faster one.',
  ],
  inputSchema: flywheelInputSchema,
  run: flywheel,
});
