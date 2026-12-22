import { createLoader } from 'nuqs';
import { describe, expect, it } from 'vitest';

import { chainsCalculator } from '~/lib/calculators/chains';
import { ToolInputError } from '~/lib/mcp/tool';
import { chains, chainsInputSchema } from '~/lib/mcp/tools/chains';

const run = (input: object) =>
  chains(chainsInputSchema.parse({ ...BASE, ...input }));

const BASE = {
  pitch: { value: 0.25, unit: 'in' },
  sprocket1Teeth: 20,
  sprocket2Teeth: 30,
  targetCenter: { value: 10, unit: 'in' },
};

describe('chains tool', () => {
  it('returns the chains on either side of the target', () => {
    const result = run({});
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
    const result = run({ targetCenter: { value: 254, unit: 'mm' } });
    expect(result.options.map((o) => o.links)).toEqual([104, 106]);
    expect(result.options[1]?.centerDistance.unit).toBe('mm');
    expect(result.options[1]?.centerDistance.value).toBeCloseTo(256.977, 2);
  });

  it('drops an option that would overlap the sprockets', () => {
    const result = run({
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
    expect(() => run({ targetCenter: { value: 0.1, unit: 'in' } })).toThrow(
      ToolInputError,
    );
  });

  it('links to the chain calculator with the same inputs', () => {
    const link = run({ allowHalfLinks: true }).link;
    expect(new URL(link).pathname).toBe('/chains');
    const state = createLoader(chainsCalculator.params)(link);
    expect(state.pitch.to('in').scalar).toBe(0.25);
    expect(state.p1Teeth).toBe(20);
    expect(state.p2Teeth).toBe(30);
    expect(state.desiredCenter.to('in').scalar).toBe(10);
    expect(state.extraCenter.scalar).toBe(0);
    expect(state.allowHalfLinks).toBe(true);
  });
});
