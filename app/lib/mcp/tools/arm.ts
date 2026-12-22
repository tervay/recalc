import type * as z from 'zod';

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
  calculatorSchema,
  downsample,
  out,
  round,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';

const CURVE_SAMPLES = 20;
// The page passes the same constant to the simulation.
const BATTERY_VOLTAGE_FILTER_SECONDS = 0.1;
const OUT = armCalculator.outputs;

export const armInputSchema = calculatorSchema(armCalculator);

function summarize(states: WpilibArmSimState[]) {
  const last = states.at(-1);
  if (!last) {
    throw new ToolInputError(
      'The simulation could not run; check for zero motors, load, length, or voltage.',
    );
  }
  return {
    timeToGoal: out(last.timeSeconds, OUT.goingUpTimeToGoal.unit),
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

export async function arm(input: z.output<typeof armInputSchema>) {
  const { motor, ratio, load, armLength, minAngle, maxAngle } = input;
  if (!maxAngle.gt(minAngle)) {
    throw new ToolInputError('The max angle must be above the min angle.');
  }

  const efficiency = input.efficiency / 100;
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
      input.statorVoltage.toDict(),
      input.supplyVoltage.toDict(),
      input.statorLimit.toDict(),
      input.supplyLimit.toDict(),
      input.batteryResistance.toDict(),
      direction,
      efficiency,
      BATTERY_VOLTAGE_FILTER_SECONDS,
    );

  const [upStates, downStates, feedforward, feedback] = await Promise.all([
    simulate(minAngle, 'up'),
    simulate(maxAngle, 'down'),
    computeArmFeedforwardGains(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      efficiency,
      load.toDict(),
      armLength.toDict(),
    ),
    computeArmFeedbackGains(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      efficiency,
      input.qPosition.toDict(),
      input.qVelocity.toDict(),
      input.rVolts.toDict(),
      input.feedbackDt.toDict(),
      input.sensorDelay.toDict(),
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

  return {
    up,
    down,
    feedforward: {
      kV: out(feedforward.kV, OUT.kV.unit),
      kA: out(feedforward.kA, OUT.kA.unit),
      kG: out(feedforward.kG, OUT.kG.unit),
    },
    feedback: {
      kP: out(feedback.kP, OUT.feedbackKP.unit),
      kD: out(feedback.kD, OUT.feedbackKD.unit),
    },
    warnings,
    link: calculatorLink(armCalculator, input),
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
