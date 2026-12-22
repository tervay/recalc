import { createLoader } from 'nuqs';
import { describe, expect, it } from 'vitest';

import { gearsCalculator } from '~/lib/calculators/gears';
import { gears, gearsInputSchema } from '~/lib/mcp/tools/gears';

const run = (input: unknown) => gears(gearsInputSchema.parse(input));

describe('gears tool', () => {
  it('computes center distance from teeth and diametral pitch', () => {
    expect(run({ gear1Teeth: 16, gear2Teeth: 36 }).centerDistance).toEqual({
      value: 1.3,
      unit: 'in',
    });
  });

  it('converts to the requested unit', () => {
    expect(
      run({ gear1Teeth: 16, gear2Teeth: 36, outputUnit: 'mm' }).centerDistance,
    ).toEqual({ value: 33.02, unit: 'mm' });
  });

  it('links to the gear calculator with the same inputs', () => {
    const link = run({
      gear1Teeth: 14,
      gear2Teeth: 50,
      diametralPitch: 32,
    }).link;
    expect(new URL(link).pathname).toBe('/gears');
    expect(createLoader(gearsCalculator.params)(link)).toEqual({
      gear1Teeth: 14,
      gear2Teeth: 50,
      gearDP: 32,
    });
  });
});
