import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { linearCalculator } from '~/lib/calculators/linear';
import { linear, linearInputSchema } from '~/lib/mcp/tools/linear';

const run = async (input: object) => linear(linearInputSchema.parse(input));
type Result = Awaited<ReturnType<typeof linear>>;
type Pick = (r: Result) => { value: number; unit: string };

const timeToGoal: Pick = (r) => r.timeToGoal;
const stallLoad: Pick = (r) => r.stallLoad ?? { value: NaN, unit: '' };
const endError: Pick = (r) => r.endError;
const guessedVelocity: Pick = (r) => r.guessedLimits.maxVelocity;
const guessedAcceleration: Pick = (r) => r.guessedLimits.maxAcceleration;
const kA: Pick = (r) => r.feedforward.kA;
const kV: Pick = (r) => r.feedforward.kV;
const kG: Pick = (r) => r.feedforward.kG;
const kP: Pick = (r) => r.feedback.kP;
const kD: Pick = (r) => r.feedback.kD;

/** The page rounds to 3 decimals; the tool rounds to 4. */
const PAGE_TOLERANCE = 0.5e-3 + 0.5e-4;
const offBy = (actual: { value: number }, expected: number) =>
  Math.abs(actual.value - expected);

// Reference values are what the linear page shows, from
// playwright-tests/linear.spec.ts-snapshots/*.yaml.
const PAGE_DEFAULTS = [
  ['time to goal', timeToGoal, 0.471, 's'],
  ['stall load', stallLoad, 53.653, 'lbs'],
  ['end error', endError, -0.019, 'in'],
  ['guessed max velocity', guessedVelocity, 134.226, 'in/s'],
  ['guessed max acceleration', guessedAcceleration, 3005.522, 'in/s2'],
  ['kA', kA, 0.018, 'V*s^2/m'],
  ['kV', kV, 3.097, 'V*s/m'],
  ['kG', kG, 0.181, 'V'],
  ['feedback kP', kP, 110.085, 'V/m'],
  ['feedback kD', kD, 2.883, 'V*s/m'],
] as const;

describe('linear tool', () => {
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
      'cascade-toggled',
      { cascade: true },
      [
        [timeToGoal, 0.393, 's'],
        [stallLoad, 26.827, 'lbs'],
        [kG, 0.362, 'V'],
        [kP, 193.461, 'V/m'],
      ],
    ],
    [
      'spoolType-htd-22',
      { spoolType: 'HTD', spoolTeeth: 22 },
      [
        [timeToGoal, 0.389, 's'],
        [stallLoad, 38.921, 'lbs'],
        [kG, 0.25, 'V'],
        [kD, 5.24, 'V*s/m'],
      ],
    ],
    [
      'angle-magnitude-changed',
      { angle: { value: 45, unit: 'deg' } },
      [
        [timeToGoal, 0.468, 's'],
        [stallLoad, 75.877, 'lbs'],
        [kG, 0.128, 'V'],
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

  it('reports the HTD spool pitch diameter it used', async () => {
    const result = await run({ spoolType: 'HTD', spoolTeeth: 22 });
    expect(result.spoolDiameter.unit).toBe('in');
    expect(offBy(result.spoolDiameter, 1.379)).toBeLessThanOrEqual(
      PAGE_TOLERANCE,
    );
  });

  it('returns a short motion curve that ends near the travel distance', async () => {
    const { samples } = await defaults;
    expect(samples.length).toBeGreaterThan(2);
    expect(samples.length).toBeLessThanOrEqual(21);
    expect(samples[0]?.time).toBeLessThan(0.01);
    expect(samples.at(-1)?.positionIn).toBeCloseTo(60, 0);
  });

  it('reports no stall load for a horizontal slide', async () => {
    const result = await run({ angle: { value: 0, unit: 'deg' } });
    expect(result.stallLoad).toBeNull();
  });

  it('uses a custom max velocity and warns when it is above what the motor can do', async () => {
    const slow = await run({
      enableCustomMaxVelocity: true,
      maxVelocity: { value: 20, unit: 'in/s' },
    });
    expect(slow.profileLimitsUsed.maxVelocity).toEqual({
      value: 20,
      unit: 'in/s',
    });
    expect(slow.timeToGoal.value).toBeGreaterThan(
      (await defaults).timeToGoal.value,
    );
    expect(slow.warnings).toEqual([]);

    const fast = await run({
      enableCustomMaxVelocity: true,
      maxVelocity: { value: 1000, unit: 'in/s' },
    });
    expect(fast.warnings.join(' ')).toContain('maximum velocity is higher');
  });

  it('warns when the load cannot reach the goal in the simulated time', async () => {
    const result = await run({
      motor: { name: 'NEO', quantity: 1 },
      load: { value: 30, unit: 'lbs' },
      ratio: 1,
      spoolType: 'custom',
      spoolDiameter: { value: 3, unit: 'in' },
    });
    expect(result.reachedGoal).toBe(false);
    expect(result.warnings.join(' ')).toContain('did not reach');
  });

  it('links to the page with the same setup', async () => {
    const result = await run({
      motor: { name: 'NEO Vortex', quantity: 2 },
      ratio: 9,
      cascade: true,
      spoolType: '#25',
      spoolTeeth: 16,
      enableCustomMaxAcceleration: true,
      maxAcceleration: { value: 100, unit: 'in/s2' },
    });
    const url = new URL(result.link);
    expect(url.pathname).toBe(linearCalculator.path);
    expect(JSON.parse(url.searchParams.get('motor') ?? '')).toEqual({
      name: 'NEO Vortex',
      quantity: 2,
    });
    expect(url.searchParams.get('ratio')).toContain('9');
    expect(url.searchParams.get('cascade')).toBe('true');
    expect(url.searchParams.get('spoolType')).toBe('#25');
    expect(url.searchParams.get('spoolTeeth')).toBe('16');
    expect(url.searchParams.get('enableCustomMaxAcceleration')).toBe('true');
    expect(url.searchParams.get('enableCustomMaxVelocity')).toBe('false');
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
    [
      'a zero spool diameter',
      { spoolDiameter: { value: 0, unit: 'in' } },
      z.ZodError,
    ],
    ['zero travel', { travelDistance: { value: 0, unit: 'in' } }, z.ZodError],
  ])('rejects %s', async (_, input, errorType) => {
    await expect(run(input)).rejects.toBeInstanceOf(errorType);
  });
});
