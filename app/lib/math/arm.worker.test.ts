import { describe, expect, it } from 'vitest';

import {
  computeArmFeedforwardGains,
  simulateArmWpilib,
} from '~/lib/math/arm.worker';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

const motor = Motor.KrakenX60sFOC(1);
const ratio = new Ratio(100, RatioType.REDUCTION);
const momentOfInertia = new Measurement(10, 'in2*lbs');
const armLength = new Measurement(24, 'in');
const minAngle = new Measurement(0, 'deg');
const maxAngle = new Measurement(90, 'deg');
const statorVoltage = new Measurement(12, 'V');
const supplyVoltage = new Measurement(12, 'V');
const statorLimit = new Measurement(60, 'A');
const supplyLimit = new Measurement(90, 'A');
const batteryResistance = new Measurement(0.015, 'Ohm');

describe('computeArmFeedforwardGains', () => {
  it('returns sane, non-zero gains for a realistic arm configuration', async () => {
    const result = await computeArmFeedforwardGains(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      1.0,
      new Measurement(15, 'lb').toDict(),
      armLength.toDict(),
    );

    expect(result.kV).toBeGreaterThan(0);
    expect(result.kA).toBeGreaterThan(0);
    expect(result.kG).toBeGreaterThanOrEqual(0);
  });
});

describe('arm', () => {
  it('should calculate the time to goal going up', async () => {
    const result = await simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      minAngle.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      'up',
      1.0,
      0.1,
    );

    expect(result).toMatchSnapshot();
  });

  it('should calculate the time to goal going down', async () => {
    const result = await simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      maxAngle.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      'down',
      1.0,
      0.1,
    );

    expect(result).toMatchSnapshot();
  });

  // Efficiency costs acceleration, not top speed, so the difference only shows
  // on an arm whose travel is dominated by the acceleration phase. The shared
  // `momentOfInertia` above gives an electrical time constant of ~26us against
  // a 0.25s sweep -- that arm is at top speed for essentially the whole move,
  // and both runs finish in the same timestep. This heavier arm spends the
  // whole sweep accelerating. Mirrored by arm_sim_test.cc's
  // SimulateArmTrajectory: LowerEfficiencyTakesLonger.
  it('efficiency below 1.0 should result in slower movement', async () => {
    const heavyMomentOfInertia = new Measurement(1, 'kg*m2');

    const fullEfficiency = await simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      heavyMomentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      minAngle.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      'up',
      1.0,
      0.1,
    );

    const reducedEfficiency = await simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      heavyMomentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      minAngle.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      'up',
      0.7,
      0.1,
    );

    const fullTime =
      fullEfficiency[fullEfficiency.length - 1]?.timeSeconds ?? 0;
    const reducedTime =
      reducedEfficiency[reducedEfficiency.length - 1]?.timeSeconds ?? 0;

    expect(reducedTime).toBeGreaterThan(fullTime);
  });

  it('should return empty array for zero ratio', async () => {
    const zeroRatio = new Ratio(0, RatioType.REDUCTION);
    const result = await simulateArmWpilib(
      motor.toDict(),
      zeroRatio.toDict(),
      momentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      minAngle.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      'up',
      1.0,
      0.1,
    );
    expect(result).toEqual([]);
  });

  it('should return empty array for efficiency above 100%', async () => {
    const result = await simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      momentOfInertia.toDict(),
      armLength.toDict(),
      minAngle.toDict(),
      maxAngle.toDict(),
      minAngle.toDict(),
      statorVoltage.toDict(),
      supplyVoltage.toDict(),
      statorLimit.toDict(),
      supplyLimit.toDict(),
      batteryResistance.toDict(),
      'up',
      1.01,
      0.1,
    );
    expect(result).toEqual([]);
  });
});

describe('arm gravity model', () => {
  it('holds a horizontal point-mass arm still at exactly the reported kG', async () => {
    const load = new Measurement(10, 'lb');
    const length = new Measurement(20, 'in');
    const pointMassMoi = load.mul(length).mul(length);
    const { kG } = await computeArmFeedforwardGains(
      motor.toDict(),
      ratio.toDict(),
      pointMassMoi.toDict(),
      0.9,
      load.toDict(),
      length.toDict(),
    );

    const states = await simulateArmWpilib(
      motor.toDict(),
      ratio.toDict(),
      pointMassMoi.toDict(),
      length.toDict(),
      new Measurement(-45, 'deg').toDict(),
      new Measurement(90, 'deg').toDict(),
      new Measurement(0, 'deg').toDict(),
      new Measurement(kG, 'V').toDict(),
      supplyVoltage.toDict(),
      new Measurement(200, 'A').toDict(),
      new Measurement(200, 'A').toDict(),
      new Measurement(0, 'Ohm').toDict(),
      'up',
      0.9,
      0.1,
    );
    const halfSecond = states.find((s) => s.timeSeconds >= 0.5)!;

    expect(Math.abs(halfSecond.angleRadians)).toBeLessThan(1e-9);
  });
});
