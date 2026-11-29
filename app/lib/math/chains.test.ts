import { describe, expect, it } from 'vitest';

import {
  calculateCenterDistance,
  calculateCenters,
  isSmallerChainSuggested,
} from '~/lib/math/chains';
import Measurement from '~/lib/models/Measurement';

describe('calculateCenterDistance', () => {
  it('calculates center distance correctly', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      30,
      50,
    );

    expect(result.to('in').scalar).toBeCloseTo(3.099, 3);
  });

  it('handles zero teeth for p1', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      0,
      30,
      50,
    );

    expect(result.to('in').scalar).toBeCloseTo(4.206, 3);
  });

  it('handles zero teeth for p2', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      0,
      50,
    );

    expect(result.to('in').scalar).toBeCloseTo(4.936, 3);
  });

  it('handles zero links', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      30,
      0,
    );

    expect(result.to('in').scalar).toBeCloseTo(-0.026, 3);
  });

  it('handles equal sprockets', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      20,
      50,
    );

    expect(result.to('in').scalar).toBeCloseTo(3.75, 3);
  });

  it('works with different chain types', () => {
    const result25 = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      30,
      50,
    );
    const result35 = calculateCenterDistance(
      new Measurement(0.375, 'in'),
      20,
      30,
      50,
    );
    const result40 = calculateCenterDistance(
      new Measurement(0.5, 'in'),
      20,
      30,
      50,
    );

    expect(result25.to('in').scalar).toBeCloseTo(3.099, 3);
    expect(result35.to('in').scalar).toBeCloseTo(4.649, 3);
    expect(result40.to('in').scalar).toBeCloseTo(6.199, 3);
    expect(result40.to('in').scalar).toBeGreaterThan(result25.to('in').scalar);
  });

  it('handles very small number of links', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      30,
      10,
    );

    expect(result.to('in').scalar).toBeCloseTo(-0.043, 3);
  });

  it('handles large number of links', () => {
    const result = calculateCenterDistance(
      new Measurement(0.25, 'in'),
      20,
      30,
      200,
    );

    expect(result.to('in').scalar).toBeCloseTo(21.871, 3);
  });
});

describe('calculateCenters', () => {
  it('calculates centers correctly', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBeCloseTo(10.117, 3);
    expect(result.smaller.distance.to('in').scalar).toBeCloseTo(9.867, 3);
    expect(result.larger.links).toBe(106);
    expect(result.smaller.links).toBe(104);
  });

  it('handles zero desired center', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      new Measurement(0, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBe(0);
    expect(result.smaller.distance.to('in').scalar).toBe(0);
    expect(result.larger.links).toBe(0);
    expect(result.smaller.links).toBe(0);
  });

  it('handles zero pitch', () => {
    const result = calculateCenters(
      new Measurement(0, 'in'),
      20,
      30,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBe(0);
    expect(result.smaller.distance.to('in').scalar).toBe(0);
    expect(result.larger.links).toBe(0);
    expect(result.smaller.links).toBe(0);
  });

  it('handles zero teeth for p1', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      0,
      30,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBe(0);
    expect(result.smaller.distance.to('in').scalar).toBe(0);
    expect(result.larger.links).toBe(0);
    expect(result.smaller.links).toBe(0);
  });

  it('handles zero teeth for p2', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      0,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBe(0);
    expect(result.smaller.distance.to('in').scalar).toBe(0);
    expect(result.larger.links).toBe(0);
    expect(result.smaller.links).toBe(0);
  });

  it('handles invalid configuration (pitch diameter too large)', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      200,
      200,
      new Measurement(1, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBe(0);
    expect(result.smaller.distance.to('in').scalar).toBe(0);
    expect(result.larger.links).toBe(0);
    expect(result.smaller.links).toBe(0);
  });

  it('works with allowHalfLinks true', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      true,
    );

    expect(result.larger.distance.to('in').scalar).toBeCloseTo(10.117, 3);
    expect(result.smaller.distance.to('in').scalar).toBeCloseTo(9.992, 3);
    expect(result.larger.links).toBe(106);
    expect(result.smaller.links).toBe(105);
  });

  it('works with allowHalfLinks false (rounds to even)', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.links).toBe(106);
    expect(result.smaller.links).toBe(104);
    expect(result.larger.links % 2).toBe(0);
    expect(result.smaller.links % 2).toBe(0);
  });

  it('handles equal sprockets', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      20,
      new Measurement(10, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBeCloseTo(10.25, 9);
    expect(result.smaller.distance.to('in').scalar).toBeCloseTo(10.0, 9);
  });

  it('offers a longer chain than the exact fit when the target is achievable', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      16,
      16,
      new Measurement(4, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect([result.smaller.links, result.larger.links]).toEqual([48, 50]);
  });

  it('offers a longer chain than the exact fit with half links allowed', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      16,
      16,
      new Measurement(4, 'in'),
      new Measurement(0, 'in'),
      true,
    );

    expect([result.smaller.links, result.larger.links]).toEqual([48, 49]);
  });

  it('picks the same chains after converting the target to millimeters', () => {
    const linksFor = (target: Measurement) => {
      const result = calculateCenters(
        new Measurement(0.25, 'in'),
        8,
        8,
        target,
        new Measurement(0, 'in'),
        false,
      );
      return [result.smaller.links, result.larger.links];
    };

    expect(linksFor(new Measurement(3 * 25.4, 'mm'))).toEqual(
      linksFor(new Measurement(3, 'in')),
    );
  });

  it('never offers a smaller chain whose center exceeds the target', () => {
    const desiredCenter = new Measurement(6.85, 'in');

    const result = calculateCenters(
      new Measurement(0.375, 'in'),
      8,
      58,
      desiredCenter,
      new Measurement(0, 'in'),
      true,
    );

    expect(result.smaller.distance.to('in').scalar).toBeLessThanOrEqual(
      desiredCenter.to('in').scalar,
    );
  });

  it('handles very small desired center', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      new Measurement(0.1, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBe(0);
    expect(result.smaller.distance.to('in').scalar).toBe(0);
  });

  it('handles very large desired center', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      new Measurement(100, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.distance.to('in').scalar).toBeCloseTo(100.124, 3);
    expect(result.smaller.distance.to('in').scalar).toBeCloseTo(99.874, 3);
  });

  it('calculates difference from target correctly', () => {
    const desiredCenter = new Measurement(10, 'in');
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      20,
      30,
      desiredCenter,
      new Measurement(0, 'in'),
      false,
    );

    expect(result.larger.differenceFromTarget.to('in').scalar).toBeCloseTo(
      0.117,
      3,
    );
    expect(result.smaller.differenceFromTarget.to('in').scalar).toBeCloseTo(
      -0.133,
      3,
    );
    expect(
      result.larger.differenceFromTarget
        .abs()
        .lte(result.smaller.differenceFromTarget.abs()),
    ).toBe(true);
  });

  describe('extra center', () => {
    const extraCenterResult = () =>
      calculateCenters(
        new Measurement(0.25, 'in'),
        20,
        30,
        new Measurement(10, 'in'),
        new Measurement(0.5, 'in'),
        false,
      );

    it('adds extra center to the larger distance', () => {
      expect(extraCenterResult().larger.distance.to('in').scalar).toBeCloseTo(
        10.617,
        3,
      );
    });

    it('adds extra center to the smaller distance', () => {
      expect(extraCenterResult().smaller.distance.to('in').scalar).toBeCloseTo(
        10.367,
        3,
      );
    });

    it('excludes extra center from the larger difference from target', () => {
      expect(
        extraCenterResult().larger.differenceFromTarget.to('in').scalar,
      ).toBeCloseTo(0.117, 3);
    });

    it('excludes extra center from the smaller difference from target', () => {
      expect(
        extraCenterResult().smaller.differenceFromTarget.to('in').scalar,
      ).toBeCloseTo(-0.133, 3);
    });

    it('does not change the larger link count', () => {
      expect(extraCenterResult().larger.links).toBe(106);
    });

    it('does not change the smaller link count', () => {
      expect(extraCenterResult().smaller.links).toBe(104);
    });

    it('converts extra center given in another unit', () => {
      const result = calculateCenters(
        new Measurement(0.25, 'in'),
        20,
        30,
        new Measurement(10, 'in'),
        new Measurement(10, 'mm'),
        false,
      );

      expect(result.larger.distance.to('in').scalar).toBeCloseTo(10.511, 3);
    });

    it('subtracts a negative extra center', () => {
      const result = calculateCenters(
        new Measurement(0.25, 'in'),
        20,
        30,
        new Measurement(10, 'in'),
        new Measurement(-0.5, 'in'),
        false,
      );

      expect(result.larger.distance.to('in').scalar).toBeCloseTo(9.617, 3);
    });

    it('keeps a zero distance for an invalid configuration', () => {
      const result = calculateCenters(
        new Measurement(0.25, 'in'),
        200,
        200,
        new Measurement(1, 'in'),
        new Measurement(0.5, 'in'),
        false,
      );

      expect(result.larger.distance.to('in').scalar).toBe(0);
    });
  });

  it('offers no smaller chain when its center would overlap the sprockets', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      16,
      16,
      new Measurement(1.3, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect([result.smaller.links, result.smaller.distance.scalar]).toEqual([
      0, 0,
    ]);
  });

  it('offers no chains when the target only clears the circular pitch approximation', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      16,
      16,
      new Measurement(1.277, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect([result.smaller.links, result.larger.links]).toEqual([0, 0]);
  });

  it('keeps the larger chain when only the smaller chain would overlap', () => {
    const result = calculateCenters(
      new Measurement(0.25, 'in'),
      16,
      16,
      new Measurement(1.3, 'in'),
      new Measurement(0, 'in'),
      false,
    );

    expect([
      result.larger.links,
      result.larger.distance.to('in').scalar,
    ]).toEqual([28, 1.5]);
  });
});

describe('isSmallerChainSuggested', () => {
  const resultsFor = (desiredCenterIn: number, teeth = 20) =>
    calculateCenters(
      new Measurement(0.25, 'in'),
      teeth,
      teeth,
      new Measurement(desiredCenterIn, 'in'),
      new Measurement(0, 'in'),
      false,
    );

  it('suggests the smaller chain when it lands closer to the target', () => {
    expect(isSmallerChainSuggested(resultsFor(10.05))).toBe(true);
  });

  it('suggests the larger chain when it lands closer to the target', () => {
    expect(isSmallerChainSuggested(resultsFor(10.2))).toBe(false);
  });

  it('never suggests a smaller chain that would overlap the sprockets', () => {
    expect(isSmallerChainSuggested(resultsFor(1.3, 16))).toBe(false);
  });
});
