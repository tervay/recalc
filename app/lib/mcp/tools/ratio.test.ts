import { createLoader } from 'nuqs';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { ratioCalculator } from '~/lib/calculators/ratio';
import { ratio, ratioInputSchema } from '~/lib/mcp/tools/ratio';

const run = (input: unknown) => ratio(ratioInputSchema.parse(input));

const STAGES = [
  [18, 72],
  [24, 48],
];

describe('ratio tool', () => {
  it('multiplies stages into a net reduction', () => {
    const result = run({ ratioPairs: STAGES });
    expect(result.netRatio).toBeCloseTo(0.125, 9);
    expect(result.reduction).toBeCloseTo(8, 9);
    expect(result.label).toBe('8.000:1 reduction');
  });

  it('labels an overdrive', () => {
    expect(run({ ratioPairs: [[48, 24]] }).label).toBe('2.000:1 overdrive');
  });

  it('rejects zero teeth', () => {
    expect(() => run({ ratioPairs: [[12, 0]] })).toThrow(z.ZodError);
  });

  it('links to the ratio calculator with the same stages', () => {
    const link = run({ ratioPairs: STAGES }).link;
    expect(new URL(link).pathname).toBe('/ratio');
    expect(createLoader(ratioCalculator.params)(link).ratioPairs).toEqual(
      STAGES,
    );
  });
});
