import { describe, expect, it } from 'vitest';

import {
  beltCenters,
  chainCenters,
  gearCenterDistance,
  ratio,
  ToolInputError,
} from '~/lib/mcp/tools';
import {
  BooleanParam,
  MeasurementParam,
  NumberParam,
  RatioPairListParam,
} from '~/lib/types/queryParams';

const params = (link: string) => {
  const url = new URL(link);
  expect(url.origin).toBe('https://reca.lc');
  return {
    path: url.pathname,
    get: (key: string) => url.searchParams.get(key) ?? '',
  };
};

describe('ratio', () => {
  it('multiplies stages into a net reduction', () => {
    const result = ratio({
      stages: [
        [18, 72],
        [24, 48],
      ],
    });
    expect(result.netRatio).toBeCloseTo(0.125, 9);
    expect(result.reduction).toBeCloseTo(8, 9);
    expect(result.label).toBe('8.000:1 reduction');
  });

  it('labels an overdrive', () => {
    expect(ratio({ stages: [[48, 24]] }).label).toBe('2.000:1 overdrive');
  });

  it('links to the ratio calculator with the same stages', () => {
    const link = params(
      ratio({
        stages: [
          [18, 72],
          [24, 48],
        ],
      }).link,
    );
    expect(link.path).toBe('/ratio');
    expect(RatioPairListParam.parse(link.get('ratioPairs'))).toEqual([
      [18, 72],
      [24, 48],
    ]);
  });
});

describe('gearCenterDistance', () => {
  it('computes center distance from teeth and diametral pitch', () => {
    const result = gearCenterDistance({
      gear1Teeth: 16,
      gear2Teeth: 36,
      diametralPitch: 20,
      outputUnit: 'in',
    });
    expect(result.centerDistance).toEqual({ value: 1.3, unit: 'in' });
  });

  it('converts to the requested unit', () => {
    const result = gearCenterDistance({
      gear1Teeth: 16,
      gear2Teeth: 36,
      diametralPitch: 20,
      outputUnit: 'mm',
    });
    expect(result.centerDistance).toEqual({ value: 33.02, unit: 'mm' });
  });

  it('links to the gear calculator', () => {
    const link = params(
      gearCenterDistance({
        gear1Teeth: 16,
        gear2Teeth: 36,
        diametralPitch: 20,
        outputUnit: 'in',
      }).link,
    );
    expect(link.path).toBe('/gears');
    expect(NumberParam.parse(link.get('gear1Teeth'))).toBe(16);
    expect(NumberParam.parse(link.get('gear2Teeth'))).toBe(36);
    expect(NumberParam.parse(link.get('gearDP'))).toBe(20);
  });
});

describe('chainCenters', () => {
  const base = {
    pitch: { value: 0.25, unit: 'in' },
    sprocket1Teeth: 20,
    sprocket2Teeth: 30,
    targetCenter: { value: 10, unit: 'in' },
    extraCenter: { value: 0, unit: 'in' },
    allowHalfLinks: false,
  } as const;

  it('returns the chains on either side of the target', () => {
    const result = chainCenters(base);
    const [smaller, larger] = result.options;
    expect(smaller?.choice).toBe('smaller');
    expect(smaller?.links).toBe(104);
    expect(smaller?.centerDistance.unit).toBe('in');
    expect(smaller?.centerDistance.value).toBeCloseTo(9.867, 3);
    expect(smaller?.differenceFromTarget.value).toBeCloseTo(-0.133, 3);
    expect(larger?.choice).toBe('larger');
    expect(larger?.links).toBe(106);
    expect(larger?.centerDistance.value).toBeCloseTo(10.117, 3);
    expect(larger?.differenceFromTarget.value).toBeCloseTo(0.117, 3);
    expect(result.recommended).toBe('larger');
  });

  it('reports lengths in the target center unit', () => {
    const result = chainCenters({
      ...base,
      targetCenter: { value: 254, unit: 'mm' },
    });
    expect(result.options.map((o) => o.links)).toEqual([104, 106]);
    expect(result.options[1]?.centerDistance.unit).toBe('mm');
    expect(result.options[1]?.centerDistance.value).toBeCloseTo(256.977, 2);
  });

  it('drops an option that would overlap the sprockets', () => {
    const result = chainCenters({
      ...base,
      sprocket1Teeth: 16,
      sprocket2Teeth: 16,
      targetCenter: { value: 1.3, unit: 'in' },
    });
    expect(result.options).toEqual([
      {
        choice: 'larger',
        links: 28,
        centerDistance: { value: 1.5, unit: 'in' },
        differenceFromTarget: { value: 0.2, unit: 'in' },
      },
    ]);
    expect(result.recommended).toBe('larger');
  });

  it('rejects a target center smaller than the sprockets allow', () => {
    expect(() =>
      chainCenters({ ...base, targetCenter: { value: 0.1, unit: 'in' } }),
    ).toThrow(ToolInputError);
  });

  it('links to the chain calculator with the same inputs', () => {
    const link = params(chainCenters(base).link);
    expect(link.path).toBe('/chains');
    expect(MeasurementParam.parse(link.get('pitch'))?.to('in').scalar).toBe(
      0.25,
    );
    expect(NumberParam.parse(link.get('p1Teeth'))).toBe(20);
    expect(NumberParam.parse(link.get('p2Teeth'))).toBe(30);
    expect(
      MeasurementParam.parse(link.get('desiredCenter'))?.to('in').scalar,
    ).toBe(10);
    expect(BooleanParam.parse(link.get('allowHalfLinks'))).toBe(false);
  });
});

describe('beltCenters', () => {
  const base = {
    pitch: { value: 5, unit: 'mm' },
    toothIncrement: 5,
    pulley1Teeth: 20,
    pulley2Teeth: 30,
    extraCenter: { value: 0, unit: 'mm' },
  } as const;

  it('finds the belts on either side of a target center', () => {
    const result = beltCenters({
      ...base,
      targetCenter: { value: 187.331, unit: 'mm' },
    });
    // 187.331 mm is the exact center for a 100-tooth belt, which the math
    // treats as the smaller option.
    expect(result.options.map((o) => [o.choice, o.beltTeeth])).toEqual([
      ['smaller', 100],
      ['larger', 105],
    ]);
    const smaller = result.options[0];
    expect(smaller?.centerDistance.value).toBeCloseTo(187.331, 3);
    expect(smaller?.centerDistance.unit).toBe('mm');
    expect(smaller?.beltLength).toEqual({ value: 500, unit: 'mm' });
    expect(smaller?.pulley1TeethInMesh).toBeGreaterThan(0);
    expect(result.recommended).toBe('smaller');
  });

  it('solves the center for a chosen belt', () => {
    const result = beltCenters({ ...base, beltTeeth: 100, outputUnit: 'mm' });
    expect(result.options).toHaveLength(1);
    expect(result.options[0]?.choice).toBe('chosen');
    expect(result.options[0]?.beltTeeth).toBe(100);
    expect(result.options[0]?.centerDistance.value).toBeCloseTo(187.331, 3);
    expect(result.options[0]).not.toHaveProperty('differenceFromTarget');
  });

  it('requires exactly one of targetCenter and beltTeeth', () => {
    expect(() => beltCenters(base)).toThrow(ToolInputError);
    expect(() =>
      beltCenters({
        ...base,
        beltTeeth: 100,
        targetCenter: { value: 187, unit: 'mm' },
      }),
    ).toThrow(ToolInputError);
  });

  it('rejects a belt too short to wrap both pulleys', () => {
    expect(() => beltCenters({ ...base, beltTeeth: 20 })).toThrow(
      ToolInputError,
    );
  });

  it('rejects a target center smaller than the pulleys allow', () => {
    expect(() =>
      beltCenters({ ...base, targetCenter: { value: 10, unit: 'mm' } }),
    ).toThrow(ToolInputError);
  });

  it('links to the belt calculator in custom-belt mode', () => {
    const link = params(beltCenters({ ...base, beltTeeth: 100 }).link);
    expect(link.path).toBe('/belts');
    expect(BooleanParam.parse(link.get('useCustomBelt'))).toBe(true);
    expect(NumberParam.parse(link.get('customBeltTeeth'))).toBe(100);
    expect(MeasurementParam.parse(link.get('pitch'))?.to('mm').scalar).toBe(5);
    expect(NumberParam.parse(link.get('toothIncrement'))).toBe(5);
  });
});
