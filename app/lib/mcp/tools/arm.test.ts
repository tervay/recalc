import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { armCalculator } from '~/lib/calculators/arm';
import { ToolInputError } from '~/lib/mcp/tool';
import { arm, armInputSchema } from '~/lib/mcp/tools/arm';

const run = async (input: object) => arm(armInputSchema.parse(input));
type Result = Awaited<ReturnType<typeof arm>>;
type Pick = (r: Result) => { value: number; unit: string };

const timeUp: Pick = (r) => r.up.timeToGoal;
const timeDown: Pick = (r) => r.down.timeToGoal;
const kV: Pick = (r) => r.feedforward.kV;
const kA: Pick = (r) => r.feedforward.kA;
const kG: Pick = (r) => r.feedforward.kG;
const kP: Pick = (r) => r.feedback.kP;
const kD: Pick = (r) => r.feedback.kD;

/** The page rounds to 3 decimals; the tool rounds to 4. */
const PAGE_TOLERANCE = 0.5e-3 + 0.5e-4;
const offBy = (actual: { value: number }, expected: number) =>
  Math.abs(actual.value - expected);

// Reference values are what the arm page shows, from
// playwright-tests/arm.spec.ts-snapshots/*.yaml. The statorLimit-magnitude
// test fills in the default (80 A), so its snapshot is the page's defaults.
const PAGE_DEFAULTS = [
  ['time to goal up', timeUp, 0.282, 's'],
  ['time to goal down', timeDown, 0.274, 's'],
  ['kV', kV, 1.967, 'V*s/rad'],
  ['kA', kA, 0.011, 'V*s^2/rad'],
  ['kG', kG, 0.174, 'V'],
  ['feedback kP', kP, 67.482, 'V/rad'],
  ['feedback kD', kD, 1.695, 'V*s/rad'],
] as const;

describe('arm tool', () => {
  const defaults = run({});

  it.each(PAGE_DEFAULTS)(
    'matches the page default %s',
    async (_, pick, expected, unit) => {
      const actual = pick(await defaults);
      expect(actual.unit).toBe(unit);
      expect(offBy(actual, expected)).toBeLessThanOrEqual(PAGE_TOLERANCE);
    },
  );

  it.each([
    [
      'motor-magnitude-changed',
      { motor: { name: 'Kraken X60 (FOC)', quantity: 2 } },
      [
        [timeUp, 0.271, 's'],
        [timeDown, 0.267, 's'],
        [kG, 0.087, 'V'],
        [kP, 42.731, 'V/rad'],
        [kD, 0.346, 'V*s/rad'],
      ],
    ],
    [
      'ratio-magnitude-changed',
      { ratio: 200 },
      [
        [timeUp, 0.524, 's'],
        [timeDown, 0.518, 's'],
        [kV, 3.933, 'V*s/rad'],
        [kG, 0.087, 'V'],
        [kP, 77.894, 'V/rad'],
      ],
    ],
    [
      'armLength-magnitude-changed',
      { armLength: { value: 12, unit: 'in' } },
      [
        [timeUp, 0.265, 's'],
        [timeDown, 0.262, 's'],
        [kA, 0.003, 'V*s^2/rad'],
        [kG, 0.087, 'V'],
        [kP, 38.022, 'V/rad'],
      ],
    ],
    [
      'load-magnitude-changed',
      { load: { value: 15, unit: 'lbs' } },
      [
        [timeUp, 0.34, 's'],
        [timeDown, 0.306, 's'],
        [kA, 0.032, 'V*s^2/rad'],
        [kG, 0.521, 'V'],
        [kP, 169.626, 'V/rad'],
        [kD, 7.247, 'V*s/rad'],
      ],
    ],
    [
      'maxAngle-magnitude-changed',
      { maxAngle: { value: 135, unit: 'deg' } },
      [
        [timeUp, 0.411, 's'],
        [timeDown, 0.406, 's'],
      ],
    ],
    [
      'qPosition-magnitude-changed',
      { qPosition: { value: 5, unit: 'deg' } },
      [
        [kP, 27.997, 'V/rad'],
        [kD, 1.664, 'V*s/rad'],
      ],
    ],
  ] as const)('matches the page snapshot %s', async (_, input, checks) => {
    const result = await run(input);
    for (const [pick, expected, unit] of checks) {
      const actual = pick(result);
      expect(actual.unit).toBe(unit);
      expect(offBy(actual, expected)).toBeLessThanOrEqual(PAGE_TOLERANCE);
    }
  });

  it('returns short swing curves from one end of travel to the other', async () => {
    const { up, down } = await defaults;
    for (const [samples, start, end] of [
      [up.samples, 0, 90],
      [down.samples, 90, 0],
    ] as const) {
      expect(samples.length).toBeGreaterThan(2);
      expect(samples.length).toBeLessThanOrEqual(21);
      expect(samples[0]?.angleDeg).toBeCloseTo(start, 0);
      expect(samples.at(-1)?.angleDeg).toBeCloseTo(end, 0);
    }
  });

  it('warns when the arm cannot reach the goal in the simulated time', async () => {
    const result = await run({
      motor: { name: 'NEO', quantity: 1 },
      ratio: 5,
      load: { value: 20, unit: 'lbs' },
    });
    expect(result.up.reachedGoal).toBe(false);
    expect(result.warnings.join(' ')).toContain('did not reach');
  });

  it('links to the page with the same setup', async () => {
    const result = await run({
      motor: { name: 'NEO Vortex', quantity: 2 },
      ratio: 60,
      armLength: { value: 30, unit: 'in' },
      maxAngle: { value: 110, unit: 'deg' },
    });
    const url = new URL(result.link);
    expect(url.pathname).toBe(armCalculator.path);
    expect(JSON.parse(url.searchParams.get('motor') ?? '')).toEqual({
      name: 'NEO Vortex',
      quantity: 2,
    });
    expect(url.searchParams.get('ratio')).toContain('60');
    expect(url.searchParams.get('armLength')).toContain('30');
    expect(url.searchParams.get('maxAngle')).toContain('110');
  });

  it.each([
    [
      'an unknown motor',
      { motor: { name: 'Warp Drive', quantity: 1 } },
      z.ZodError,
    ],
    ['zero efficiency', { efficiency: 0 }, z.ZodError],
    ['a zero ratio', { ratio: 0 }, z.ZodError],
    ['zero load', { load: { value: 0, unit: 'lbs' } }, z.ZodError],
    ['a zero arm length', { armLength: { value: 0, unit: 'in' } }, z.ZodError],
    [
      'a max angle at or below the min angle',
      {
        minAngle: { value: 90, unit: 'deg' },
        maxAngle: { value: 45, unit: 'deg' },
      },
      ToolInputError,
    ],
  ])('rejects %s', async (_, input, errorType) => {
    await expect(run(input)).rejects.toBeInstanceOf(errorType);
  });
});
