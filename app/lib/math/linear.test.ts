import { describe, expect, it } from 'vitest';

import {
  calculateGuessedLimits,
  calculateStallLoad,
  carriageSpoolDiameter,
  inclinedStallLoad,
} from '~/lib/math/linear';
import { trapezoidProfileDurationSeconds } from '~/lib/math/optimizerUtils';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

describe('carriageSpoolDiameter', () => {
  it('doubles the spool diameter for a two-stage cascade', () => {
    expect(
      carriageSpoolDiameter(new Measurement(1.5, 'in'), true).to('in').scalar,
    ).toBe(3);
  });

  it('keeps the spool diameter for a single-stage elevator', () => {
    expect(
      carriageSpoolDiameter(new Measurement(1.5, 'in'), false).to('in').scalar,
    ).toBe(1.5);
  });
});

describe('inclinedStallLoad', () => {
  const vertical = new Measurement(40, 'lb');
  const poundsAt = (degrees: number) =>
    inclinedStallLoad(vertical, new Measurement(degrees, 'deg'))?.to('lb')
      .scalar;

  it('keeps the vertical stall load when vertical', () => {
    expect(poundsAt(90)).toBeCloseTo(40, 9);
  });

  it('holds twice the vertical stall load on a 30 degree incline', () => {
    expect(poundsAt(30)).toBeCloseTo(80, 9);
  });

  it('holds the same load downhill as on the matching uphill incline', () => {
    expect(poundsAt(-30)).toBeCloseTo(80, 9);
  });

  it('reports no stall load when horizontal', () => {
    expect(inclinedStallLoad(vertical, new Measurement(0, 'deg'))).toBeNull();
  });
});

describe('calculateStallLoad', () => {
  it('calculates stall load correctly', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(17.832, 3);
  });

  it('handles zero spool diameter', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(0, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(0, 3);
  });

  it('handles zero motor quantity', () => {
    const motor = Motor.KrakenX60sFOC(0);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(0, 3);
  });

  it('handles zero ratio', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(0, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(0, 3);
  });

  it('handles zero efficiency', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 0;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(0, 3);
  });

  it('handles zero current limit', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(0, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(0, 3);
  });

  it('handles different ratios', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio1 = new Ratio(1, RatioType.REDUCTION);
    const ratio2 = new Ratio(4, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result1 = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio1,
      efficiency,
      statorVoltage,
    );

    const result2 = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio2,
      efficiency,
      statorVoltage,
    );

    expect(result1.to('lb').scalar).toBeCloseTo(8.916, 3);
    expect(result2.to('lb').scalar).toBeCloseTo(35.664, 3);
    expect(Math.abs(result2.to('lb').scalar)).toBeGreaterThan(
      Math.abs(result1.to('lb').scalar),
    );
  });

  it('handles different efficiencies', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency1 = 50;
    const efficiency2 = 100;
    const statorVoltage = new Measurement(12, 'V');

    const result1 = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency1,
      statorVoltage,
    );

    const result2 = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency2,
      statorVoltage,
    );

    expect(result1.to('lb').scalar).toBeCloseTo(9.907, 3);
    expect(result2.to('lb').scalar).toBeCloseTo(19.8135, 3);
    expect(Math.abs(result2.to('lb').scalar)).toBeGreaterThan(
      Math.abs(result1.to('lb').scalar),
    );
  });

  it('handles multiple motors', () => {
    const motor = Motor.KrakenX60sFOC(2);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(2, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(35.664, 3);
  });

  it('handles very small spool diameter', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const currentLimit = new Measurement(60, 'A');
    const spoolDiameter = new Measurement(0.001, 'in');
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const efficiency = 90;
    const statorVoltage = new Measurement(12, 'V');

    const result = calculateStallLoad(
      motor,
      currentLimit,
      spoolDiameter,
      ratio,
      efficiency,
      statorVoltage,
    );

    expect(result.to('lb').scalar).toBeCloseTo(35664.377, 2);
  });
  it('never exceeds the motor stall torque when the current limit is above stall current', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const stallLoadAt = (amps: number) =>
      calculateStallLoad(
        motor,
        new Measurement(amps, 'A'),
        new Measurement(2, 'in'),
        new Ratio(1, RatioType.REDUCTION),
        100,
        new Measurement(12, 'V'),
      ).to('lb').scalar;

    expect(stallLoadAt(1000)).toBeCloseTo(
      stallLoadAt(motor.stallCurrent.to('A').scalar),
      6,
    );
  });

  it('scales the stall current with stator voltage', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const stallLoadAt = (volts: number) =>
      calculateStallLoad(
        motor,
        new Measurement(1000, 'A'),
        new Measurement(2, 'in'),
        new Ratio(1, RatioType.REDUCTION),
        100,
        new Measurement(volts, 'V'),
      ).to('lb').scalar;

    expect(stallLoadAt(6)).toBeLessThan(stallLoadAt(12));
  });
});

describe('calculateGuessedLimits', () => {
  it('produces reasonable guessed limits for a typical elevator', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const spoolDiameter = new Measurement(1.5, 'in');
    const statorLimit = new Measurement(80, 'A');
    const supplyLimit = new Measurement(60, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 100;

    const { v_max_guessed, a_max_guessed } = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
    );

    expect(v_max_guessed.to('m/s').scalar).toBeGreaterThan(0.5);
    expect(a_max_guessed.to('m/s^2').scalar).toBeGreaterThan(1);
  });

  it('estimates a higher gravity-limited velocity with more parallel motors', () => {
    const guessedVelocityFor = (quantity: number) =>
      calculateGuessedLimits(
        Motor.KrakenX60sFOC(quantity),
        new Ratio(4, RatioType.REDUCTION),
        new Measurement(15, 'lb'),
        new Measurement(1.5, 'in'),
        new Measurement(80, 'A'),
        new Measurement(60, 'A'),
        new Measurement(12, 'V'),
        new Measurement(90, 'deg'),
        100,
      ).v_max_guessed.to('m/s').scalar;

    expect(guessedVelocityFor(4)).toBeGreaterThan(guessedVelocityFor(1));
  });

  it('returns zero guessed velocity when there are no motors', () => {
    const { v_max_guessed } = calculateGuessedLimits(
      Motor.KrakenX60sFOC(0),
      new Ratio(4, RatioType.REDUCTION),
      new Measurement(15, 'lb'),
      new Measurement(1.5, 'in'),
      new Measurement(80, 'A'),
      new Measurement(60, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      100,
    );

    expect(v_max_guessed.to('m/s').scalar).toBe(0);
  });

  it('never returns the 0.1 floor for a reasonable mechanism', () => {
    const motor = Motor.KrakenX60sFOC(2);
    const ratio = new Ratio(2, RatioType.REDUCTION);
    const load = new Measurement(10, 'lb');
    const spoolDiameter = new Measurement(2, 'in');
    const statorLimit = new Measurement(40, 'A');
    const supplyLimit = new Measurement(40, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 90;

    const { v_max_guessed, a_max_guessed } = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
    );

    expect(v_max_guessed.to('m/s').scalar).toBeGreaterThan(0.1);
    expect(a_max_guessed.to('m/s^2').scalar).toBeGreaterThan(0.1);
  });

  it('expects efficiency as a percentage, not a decimal', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const spoolDiameter = new Measurement(1.5, 'in');
    const statorLimit = new Measurement(80, 'A');
    const supplyLimit = new Measurement(60, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');

    const withPercentage = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      100,
    );

    const withDecimal = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      1,
    );

    expect(withPercentage.a_max_guessed.to('m/s^2').scalar).toBeGreaterThan(1);
    expect(withDecimal.a_max_guessed.to('m/s^2').scalar).toBeLessThan(0.2);
  });

  it('expects spoolDiameter, not spool radius', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const statorLimit = new Measurement(80, 'A');
    const supplyLimit = new Measurement(60, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 100;

    const withDiameter = calculateGuessedLimits(
      motor,
      ratio,
      load,
      new Measurement(2, 'in'),
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
    );

    const withRadius = calculateGuessedLimits(
      motor,
      ratio,
      load,
      new Measurement(1, 'in'),
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
    );

    expect(withDiameter.v_max_guessed.to('m/s').scalar).toBeGreaterThan(
      withRadius.v_max_guessed.to('m/s').scalar,
    );
  });

  it('expects per-motor current limits, not total', () => {
    const motor = Motor.KrakenX60sFOC(2);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const spoolDiameter = new Measurement(1.5, 'in');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 100;

    const perMotor = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      new Measurement(40, 'A'),
      new Measurement(40, 'A'),
      supplyVoltage,
      angle,
      efficiency,
    );

    const doubled = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      new Measurement(80, 'A'),
      new Measurement(80, 'A'),
      supplyVoltage,
      angle,
      efficiency,
    );

    expect(doubled.a_max_guessed.to('m/s^2').scalar).toBeGreaterThan(
      perMotor.a_max_guessed.to('m/s^2').scalar,
    );
  });

  it('caps guessed velocity when rVolts is lower than supply voltage', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const spoolDiameter = new Measurement(1.5, 'in');
    const statorLimit = new Measurement(80, 'A');
    const supplyLimit = new Measurement(60, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 100;

    const fullVoltage = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
      new Measurement(12, 'V'),
    );

    const halfVoltage = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
      new Measurement(6, 'V'),
    );

    expect(fullVoltage.v_max_guessed.to('m/s').scalar).toBeGreaterThan(
      halfVoltage.v_max_guessed.to('m/s').scalar,
    );
  });

  it('caps guessed acceleration when rVolts is the binding constraint', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const spoolDiameter = new Measurement(1.5, 'in');
    const statorLimit = new Measurement(200, 'A');
    const supplyLimit = new Measurement(200, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 100;

    const fullVoltage = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
      new Measurement(12, 'V'),
    );

    const lowVoltage = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
      new Measurement(3, 'V'),
    );

    expect(fullVoltage.a_max_guessed.to('m/s^2').scalar).toBeGreaterThan(
      lowVoltage.a_max_guessed.to('m/s^2').scalar,
    );
  });

  it('uses parallel resistance when supply power limits acceleration', () => {
    const guessedAccelerationFor = (quantity: number) =>
      calculateGuessedLimits(
        Motor.KrakenX60sFOC(quantity),
        new Ratio(2, RatioType.REDUCTION),
        new Measurement(5 * quantity, 'lb'),
        new Measurement(1, 'in'),
        new Measurement(1000, 'A'),
        new Measurement(1, 'A'),
        new Measurement(12, 'V'),
        new Measurement(0, 'deg'),
        100,
      ).a_max_guessed.to('m/s^2').scalar;

    expect(guessedAccelerationFor(4)).toBeCloseTo(guessedAccelerationFor(1), 6);
  });

  const GRAVITY_MPS2 = 9.80665;

  function peakSupplyWatts(
    v: Measurement,
    a: Measurement,
    loadKg: number,
    travelMeters: number,
  ): number {
    const vMPS = v.to('m/s').scalar;
    const aMPS2 = a.to('m/s^2').scalar;
    const peakV = Math.min(vMPS, Math.sqrt(aMPS2 * travelMeters));
    return loadKg * (aMPS2 + GRAVITY_MPS2) * peakV;
  }

  it('clamps the guessed profile to the supply power budget when given a distance', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const args = [
      motor,
      new Ratio(1.75, RatioType.REDUCTION),
      new Measurement(5, 'lb'),
      new Measurement(1, 'in'),
      new Measurement(50, 'A'),
      new Measurement(10, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      100,
      new Measurement(12, 'V'),
    ] as const;

    const unclamped = calculateGuessedLimits(...args);
    const clamped = calculateGuessedLimits(...args, new Measurement(60, 'in'));

    const loadKg = new Measurement(5, 'lb').to('kg').scalar;
    const travelMeters = new Measurement(60, 'in').to('m').scalar;
    const budget = 12 * 10;

    expect(
      peakSupplyWatts(
        unclamped.v_max_guessed,
        unclamped.a_max_guessed,
        loadKg,
        travelMeters,
      ),
    ).toBeGreaterThan(2.5 * budget);

    expect(
      peakSupplyWatts(
        clamped.v_max_guessed,
        clamped.a_max_guessed,
        loadKg,
        travelMeters,
      ),
    ).toBeLessThan(2 * budget);
  });

  it('uses parallel resistance in a distance-aware supply-limited profile', () => {
    const guessedProfileFor = (quantity: number) => {
      const result = calculateGuessedLimits(
        Motor.KrakenX60sFOC(quantity),
        new Ratio(1.75, RatioType.REDUCTION),
        new Measurement(5 * quantity, 'lb'),
        new Measurement(1, 'in'),
        new Measurement(50, 'A'),
        new Measurement(10, 'A'),
        new Measurement(12, 'V'),
        new Measurement(90, 'deg'),
        100,
        new Measurement(12, 'V'),
        new Measurement(60, 'in'),
      );

      return {
        accelerationMPS2: result.a_max_guessed.to('m/s^2').scalar,
        velocityMPS: result.v_max_guessed.to('m/s').scalar,
      };
    };

    const oneMotor = guessedProfileFor(1);
    const fourMotors = guessedProfileFor(4);

    expect(fourMotors.velocityMPS).toBeCloseTo(oneMotor.velocityMPS, 6);
    expect(fourMotors.accelerationMPS2).toBeCloseTo(
      oneMotor.accelerationMPS2,
      6,
    );
  });

  it('leaves an already-feasible profile untouched when given a distance', () => {
    const feasibleCases: Array<[number, number]> = [
      [80, 60],
      [50, 30],
    ];

    for (const [stator, supply] of feasibleCases) {
      const args = [
        Motor.KrakenX60sFOC(1),
        new Ratio(2, RatioType.REDUCTION),
        new Measurement(5, 'lb'),
        new Measurement(1, 'in'),
        new Measurement(stator, 'A'),
        new Measurement(supply, 'A'),
        new Measurement(12, 'V'),
        new Measurement(90, 'deg'),
        100,
        new Measurement(12, 'V'),
      ] as const;

      const without = calculateGuessedLimits(...args);
      const withDistance = calculateGuessedLimits(
        ...args,
        new Measurement(60, 'in'),
      );

      expect(withDistance.v_max_guessed.to('m/s').scalar).toBeCloseTo(
        without.v_max_guessed.to('m/s').scalar,
        6,
      );
      expect(withDistance.a_max_guessed.to('m/s^2').scalar).toBeCloseTo(
        without.a_max_guessed.to('m/s^2').scalar,
        6,
      );
    }
  });

  it('prefers a lower acceleration over a lower cruise when clamping for power', () => {
    const clamped = calculateGuessedLimits(
      Motor.KrakenX60sFOC(1),
      new Ratio(1.75, RatioType.REDUCTION),
      new Measurement(5, 'lb'),
      new Measurement(1, 'in'),
      new Measurement(50, 'A'),
      new Measurement(10, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      100,
      new Measurement(12, 'V'),
      new Measurement(60, 'in'),
    );

    const v = clamped.v_max_guessed.to('m/s').scalar;
    const a = clamped.a_max_guessed.to('m/s^2').scalar;

    expect(v).toBeGreaterThan(2);
    expect(v).toBeLessThan(3.2);
    expect(a).toBeGreaterThan(8);
    expect(a).toBeLessThan(20);
  });

  function guessedProfileForStatorLimit(statorAmps: number) {
    const result = calculateGuessedLimits(
      Motor.KrakenX60sFOC(2),
      new Ratio(2, RatioType.REDUCTION),
      new Measurement(12, 'lb'),
      new Measurement(1, 'in'),
      new Measurement(statorAmps, 'A'),
      new Measurement(60, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      95,
      new Measurement(12, 'V'),
      new Measurement(60, 'in'),
    );
    return {
      accelerationMPS2: result.a_max_guessed.to('m/s^2').scalar,
      velocityMPS: result.v_max_guessed.to('m/s').scalar,
    };
  }

  const STATOR_SWEEP_AMPS = Array.from({ length: 61 }, (_, i) => 100 + i);

  it('never lowers the guessed acceleration when the stator limit increases', () => {
    const accelerations = STATOR_SWEEP_AMPS.map(
      (amps) => guessedProfileForStatorLimit(amps).accelerationMPS2,
    );
    const drops = accelerations.filter(
      (a, i) => i > 0 && a < accelerations[i - 1] - 1e-9,
    );

    expect(drops).toEqual([]);
  });

  it('never lowers the guessed velocity when the stator limit increases', () => {
    const velocities = STATOR_SWEEP_AMPS.map(
      (amps) => guessedProfileForStatorLimit(amps).velocityMPS,
    );
    const drops = velocities.filter(
      (v, i) => i > 0 && v < velocities[i - 1] - 1e-9,
    );

    expect(drops).toEqual([]);
  });

  it('is unaffected by rVolts when it exceeds supply voltage', () => {
    const motor = Motor.KrakenX60sFOC(1);
    const ratio = new Ratio(4, RatioType.REDUCTION);
    const load = new Measurement(15, 'lb');
    const spoolDiameter = new Measurement(1.5, 'in');
    const statorLimit = new Measurement(80, 'A');
    const supplyLimit = new Measurement(60, 'A');
    const supplyVoltage = new Measurement(12, 'V');
    const angle = new Measurement(90, 'deg');
    const efficiency = 100;

    const at12V = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
      new Measurement(12, 'V'),
    );

    const at24V = calculateGuessedLimits(
      motor,
      ratio,
      load,
      spoolDiameter,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      angle,
      efficiency,
      new Measurement(24, 'V'),
    );

    expect(at12V.v_max_guessed.to('m/s').scalar).toBeCloseTo(
      at24V.v_max_guessed.to('m/s').scalar,
      3,
    );
    expect(at12V.a_max_guessed.to('m/s^2').scalar).toBeCloseTo(
      at24V.a_max_guessed.to('m/s^2').scalar,
      3,
    );
  });

  function accelerationWithUnboundedLimits(
    rVolts: number,
    travelDistance: Measurement | null,
  ): number {
    return calculateGuessedLimits(
      Motor.KrakenX60sFOC(1),
      new Ratio(10, RatioType.REDUCTION),
      new Measurement(15, 'lb'),
      new Measurement(1.5, 'in'),
      new Measurement(1000, 'A'),
      new Measurement(1000, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      100,
      new Measurement(rVolts, 'V'),
      travelDistance,
    ).a_max_guessed.to('m/s^2').scalar;
  }

  it('caps stall current at the supply voltage when rVolts exceeds it', () => {
    expect(accelerationWithUnboundedLimits(24, null)).toBeCloseTo(
      accelerationWithUnboundedLimits(12, null),
      6,
    );
  });

  it('caps the distance-aware profile at the supply voltage when rVolts exceeds it', () => {
    const travel = new Measurement(60, 'in');

    expect(accelerationWithUnboundedLimits(24, travel)).toBeCloseTo(
      accelerationWithUnboundedLimits(12, travel),
      6,
    );
  });

  it('guesses no spare acceleration for a load equal to the stall load', () => {
    const motor = Motor.fromName('Snowblower', 1);
    const ratio = new Ratio(20, RatioType.REDUCTION);
    const spoolDiameter = new Measurement(1.5, 'in');
    const statorLimit = new Measurement(15, 'A');
    const stallLoad = calculateStallLoad(
      motor,
      statorLimit,
      spoolDiameter,
      ratio,
      90,
      new Measurement(12, 'V'),
    );

    const { a_max_guessed } = calculateGuessedLimits(
      motor,
      ratio,
      stallLoad,
      spoolDiameter,
      statorLimit,
      new Measurement(1000, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      90,
    );

    expect(a_max_guessed.to('m/s^2').scalar).toBeCloseTo(0.1, 9);
  });

  it('never speeds up a near-stall profile when the load grows', () => {
    const travel = new Measurement(4.845, 'in');
    const profileSecondsFor = (loadLb: number) => {
      const { v_max_guessed, a_max_guessed } = calculateGuessedLimits(
        Motor.fromName('V5 Smart Motor (Red)', 1),
        new Ratio(10.488, RatioType.REDUCTION),
        new Measurement(loadLb, 'lb'),
        new Measurement(1.553, 'in'),
        new Measurement(147.8, 'A'),
        new Measurement(45.29, 'A'),
        new Measurement(11.04, 'V'),
        new Measurement(78.13, 'deg'),
        80.82,
        new Measurement(9.666, 'V'),
        travel,
      );
      return trapezoidProfileDurationSeconds(
        travel.to('m').scalar,
        v_max_guessed.to('m/s').scalar,
        a_max_guessed.to('m/s^2').scalar,
      );
    };

    expect(profileSecondsFor(24.78 * 1.02)).toBeGreaterThanOrEqual(
      profileSecondsFor(24.78),
    );
  });

  describe('achievable limits for a supply-limited profile', () => {
    const args = [
      Motor.KrakenX60sFOC(1),
      new Ratio(3, RatioType.REDUCTION),
      new Measurement(10, 'lb'),
      new Measurement(1.5, 'in'),
      new Measurement(80, 'A'),
      new Measurement(20, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      90,
      new Measurement(12, 'V'),
    ] as const;
    const unconstrained = calculateGuessedLimits(...args, null);
    const profiled = calculateGuessedLimits(...args, new Measurement(60, 'in'));

    it('cruises the profile below the top speed', () => {
      expect(profiled.v_max_guessed.to('m/s').scalar).toBeLessThan(
        unconstrained.v_max_guessed.to('m/s').scalar,
      );
    });

    it('reports the top speed as the achievable velocity', () => {
      expect(profiled.v_max_achievable.to('m/s').scalar).toBe(
        unconstrained.v_max_guessed.to('m/s').scalar,
      );
    });

    it('reports the low-speed acceleration as the achievable acceleration', () => {
      expect(profiled.a_max_achievable.to('m/s^2').scalar).toBe(
        unconstrained.a_max_guessed.to('m/s^2').scalar,
      );
    });
  });

  it('reports zero achievable limits for a guarded zero input', () => {
    const { v_max_achievable, a_max_achievable } = calculateGuessedLimits(
      Motor.KrakenX60sFOC(1),
      new Ratio(3, RatioType.REDUCTION),
      new Measurement(0, 'lb'),
      new Measurement(1.5, 'in'),
      new Measurement(80, 'A'),
      new Measurement(20, 'A'),
      new Measurement(12, 'V'),
      new Measurement(90, 'deg'),
      90,
    );

    expect([
      v_max_achievable.to('m/s').scalar,
      a_max_achievable.to('m/s^2').scalar,
    ]).toEqual([0, 0]);
  });
});
