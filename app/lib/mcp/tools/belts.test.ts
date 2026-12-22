import { createLoader } from 'nuqs';
import { describe, expect, it } from 'vitest';

import { beltsCalculator } from '~/lib/calculators/belts';
import { ToolInputError } from '~/lib/mcp/tool';
import { belts, beltsInputSchema } from '~/lib/mcp/tools/belts';

const run = (input: object) =>
  belts(beltsInputSchema.parse({ ...BASE, ...input }));

const BASE = {
  pitch: { value: 5, unit: 'mm' },
  toothIncrement: 5,
  pulley1Teeth: 20,
  pulley2Teeth: 30,
};

describe('belts tool', () => {
  it('finds the belts on either side of a target center', () => {
    const result = run({ targetCenter: { value: 187.331, unit: 'mm' } });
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
    const result = run({ beltTeeth: 100, outputUnit: 'mm' });
    expect(result.options).toHaveLength(1);
    expect(result.options[0]?.choice).toBe('chosen');
    expect(result.options[0]?.beltTeeth).toBe(100);
    expect(result.options[0]?.centerDistance.value).toBeCloseTo(187.331, 3);
    expect(result.options[0]).not.toHaveProperty('differenceFromTarget');
  });

  it('requires exactly one of targetCenter and beltTeeth', () => {
    expect(() => run({})).toThrow(ToolInputError);
    expect(() =>
      run({ beltTeeth: 100, targetCenter: { value: 187, unit: 'mm' } }),
    ).toThrow(ToolInputError);
  });

  it('rejects a belt too short to wrap both pulleys', () => {
    expect(() => run({ beltTeeth: 20 })).toThrow(ToolInputError);
  });

  it('rejects a target center smaller than the pulleys allow', () => {
    expect(() => run({ targetCenter: { value: 10, unit: 'mm' } })).toThrow(
      ToolInputError,
    );
  });

  it('links to the belt calculator in custom-belt mode', () => {
    const state = createLoader(beltsCalculator.params)(
      run({ beltTeeth: 100 }).link,
    );
    expect(state.useCustomBelt).toBe(true);
    expect(state.customBeltTeeth).toBe(100);
    expect(state.pitch.to('mm').scalar).toBe(5);
    expect(state.toothIncrement).toBe(5);
    expect([state.p1Teeth, state.p2Teeth]).toEqual([20, 30]);
  });

  it('links to the belt calculator in target-center mode', () => {
    const link = run({ targetCenter: { value: 7, unit: 'in' } }).link;
    expect(new URL(link).pathname).toBe('/belts');
    const state = createLoader(beltsCalculator.params)(link);
    expect(state.useCustomBelt).toBe(false);
    expect(state.desiredCenter.to('in').scalar).toBe(7);
  });
});
