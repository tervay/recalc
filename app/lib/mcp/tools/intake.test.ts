import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { intakeCalculator } from '~/lib/calculators/intake';
import { ToolInputError } from '~/lib/mcp/tool';
import { intake, intakeInputSchema } from '~/lib/mcp/tools/intake';

const run = (input: object) => intake(intakeInputSchema.parse(input));

const offBy = (actual: { value: number }, expected: number) =>
  Math.abs(actual.value - expected);

const row = (result: ReturnType<typeof intake>, motor: string) => {
  const found = result.recommendedRatios.find((r) => r.motor === motor);
  if (!found) throw new Error(`no row for ${motor}`);
  return found;
};

// Reference values are what the intake page shows, from
// playwright-tests/intake.spec.ts-snapshots/*.yaml. The page rounds linear
// speed to 0.1 ft/s, time to 0.01 s, and the table to 0.01.
describe('intake tool', () => {
  it.each([
    ['page defaults', {}, 33.6],
    ['ratio 5', { reduction: 5 }, 10.1],
    ['NEO motor', { motor: { name: 'NEO', quantity: 1 } }, 34.4],
    ['1 in roller', { rollerDiameter: { value: 1, unit: 'in' } }, 16.8],
  ])('matches the page surface speed for %s', (_, input, expected) => {
    const { surfaceSpeed } = run(input);
    expect(surfaceSpeed.unit).toBe('ft/s');
    expect(offBy(surfaceSpeed, expected)).toBeLessThanOrEqual(0.05 + 0.5e-4);
  });

  it('matches the page time to goal', () => {
    expect(offBy(run({}).timeToGoal, 0.04)).toBeLessThanOrEqual(0.005);
    expect(offBy(run({ reduction: 5 }).timeToGoal, 0.12)).toBeLessThanOrEqual(
      0.005,
    );
  });

  it.each([
    [
      'page defaults',
      {},
      [
        ['NEO', 1.46, 0.81],
        ['Kraken X60 (FOC)', 1.43, 0.75],
      ],
    ],
    [
      'two motors',
      { motor: { name: 'Kraken X60 (FOC)', quantity: 2 } },
      [
        ['Thrifty Pulsar', 1.86, 1.69],
        ['NEO', 1.46, 1.62],
      ],
    ],
    [
      'drivetrain at 20 ft/s',
      { drivetrainSpeed: { value: 20, unit: 'ft/s' } },
      [
        ['NEO', 1.29, 0.71],
        ['Kraken X60 (FOC)', 1.26, 0.66],
      ],
    ],
  ] as const)(
    'matches the page recommended ratio table for %s',
    (_, input, checks) => {
      const result = run(input);
      for (const [motor, ratio, torque] of checks) {
        const r = row(result, motor);
        expect(Math.abs(r.reduction - ratio)).toBeLessThanOrEqual(0.005 + 1e-4);
        expect(r.stallTorque.unit).toBe('N*m');
        expect(offBy(r.stallTorque, torque)).toBeLessThanOrEqual(0.005 + 1e-4);
      }
    },
  );

  it('sorts the table by stall torque and lists only motors from the same program', () => {
    const { recommendedRatios } = run({});
    const torques = recommendedRatios.map((r) => r.stallTorque.value);
    expect(torques).toEqual(torques.toSorted((a, b) => b - a));
    expect(recommendedRatios[0]?.motor).toBe('Thrifty Pulsar');
    expect(recommendedRatios.map((r) => r.motor)).not.toContain('HD Hex');
  });

  it('reports the recommended reduction for the selected motor', () => {
    expect(run({}).recommendedReductionForMotor).toBeCloseTo(1.43, 2);
  });

  it('links to the page with the same setup', () => {
    const result = run({
      motor: { name: 'NEO', quantity: 2 },
      reduction: 3,
      rollerDiameter: { value: 4, unit: 'in' },
    });
    const url = new URL(result.link);
    expect(url.pathname).toBe(intakeCalculator.path);
    expect(JSON.parse(url.searchParams.get('motor') ?? '')).toEqual({
      name: 'NEO',
      quantity: 2,
    });
    expect(url.searchParams.get('ratio')).toContain('3');
    expect(url.searchParams.get('rollerDiameter')).toContain('4');
  });

  it.each([
    [
      'an unknown motor',
      { motor: { name: 'Warp Drive', quantity: 1 } },
      z.ZodError,
    ],
    ['a zero reduction', { reduction: 0 }, z.ZodError],
    [
      'a zero roller diameter',
      { rollerDiameter: { value: 0, unit: 'in' } },
      ToolInputError,
    ],
    [
      'a zero drivetrain speed',
      { drivetrainSpeed: { value: 0, unit: 'ft/s' } },
      ToolInputError,
    ],
    [
      'zero travel',
      { travelDistance: { value: 0, unit: 'in' } },
      ToolInputError,
    ],
  ])('rejects %s', (_, input, errorType) => {
    expect(() => run(input)).toThrow(errorType);
  });
});
