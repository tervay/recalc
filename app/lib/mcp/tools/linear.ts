import type * as z from 'zod';

import { linearCalculator } from '~/lib/calculators/linear';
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
  calculatorSchema,
  downsample,
  out,
  round,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import { spoolPitchDiameter } from '~/lib/spoolPitchDiameter';

const CURVE_SAMPLES = 20;
const OUT = linearCalculator.outputs;

export const linearInputSchema = calculatorSchema(linearCalculator);

type Input = z.output<typeof linearInputSchema>;

const limitsOut = (velocity: Measurement, acceleration: Measurement) => ({
  maxVelocity: out(velocity, OUT.guessedMaxVelocity.unit),
  maxAcceleration: out(acceleration, OUT.guessedMaxAcceleration.unit),
});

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
  const { motor, ratio, efficiency, load, travelDistance, angle } = input;
  const { statorLimit, supplyLimit, supplyVoltage, rVolts } = input;
  const { qPosition, qVelocity, sensorDelay, feedbackDt } = input;

  const spoolDiameter =
    input.spoolType === 'custom'
      ? input.spoolDiameter
      : spoolPitchDiameter(input.spoolType, input.spoolTeeth);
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
  const maxVelocity = input.enableCustomMaxVelocity
    ? input.maxVelocity
    : limits.v_max_guessed;
  const maxAcceleration = input.enableCustomMaxAcceleration
    ? input.maxAcceleration
    : limits.a_max_guessed;
  for (const warning of [
    input.enableCustomMaxVelocity &&
      tooFastWarning(
        'velocity',
        maxVelocity,
        limits.v_max_achievable,
        OUT.guessedMaxVelocity.unit,
      ),
    input.enableCustomMaxAcceleration &&
      tooFastWarning(
        'acceleration',
        maxAcceleration,
        limits.a_max_achievable,
        OUT.guessedMaxAcceleration.unit,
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
      batteryResistance: input.batteryResistance.toDict(),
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
      kalmanFilterPositionStdDev: input.kalmanFilterPositionStdDev.toDict(),
      kalmanFilterVelocityStdDev: input.kalmanFilterVelocityStdDev.toDict(),
      kalmanFilterEncoderPositionStdDev:
        input.kalmanFilterEncoderPositionStdDev.toDict(),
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

  return {
    timeToGoal: out(last.timeToGoalSeconds, OUT.timeToGoal.unit),
    reachedGoal: last.success,
    endError: out(
      travelDistance.sub(new Measurement(last.positionMeters, 'm')),
      OUT.endError.unit,
    ),
    stallLoad: stallLoad && out(stallLoad, OUT.stallLoad.unit),
    spoolDiameter: out(spoolDiameter, OUT.spoolPitchDiameter.unit),
    guessedLimits: limitsOut(limits.v_max_guessed, limits.a_max_guessed),
    achievableLimits: limitsOut(
      limits.v_max_achievable,
      limits.a_max_achievable,
    ),
    profileLimitsUsed: limitsOut(maxVelocity, maxAcceleration),
    feedforward: {
      kV: out(feedforward.kV, OUT.kV.unit),
      kA: out(feedforward.kA, OUT.kA.unit),
      kG: out(feedforward.kG, OUT.kG.unit),
    },
    feedback: {
      kP: out(feedback.kP, OUT.feedbackKP.unit),
      kD: out(feedback.kD, OUT.feedbackKD.unit),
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
    link: calculatorLink(linearCalculator, input),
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
