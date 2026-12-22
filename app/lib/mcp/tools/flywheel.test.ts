import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { flywheelCalculator } from '~/lib/calculators/flywheel';
import { ToolInputError } from '~/lib/mcp/tool';
import { flywheel, flywheelInputSchema } from '~/lib/mcp/tools/flywheel';

const run = async (input: object) => flywheel(flywheelInputSchema.parse(input));
type Result = Awaited<ReturnType<typeof flywheel>>;
const defaults = run({ optimize: false });

describe('flywheel tool', () => {
  // Reference values are what the flywheel page shows for its defaults, from
  // playwright-tests/flywheel.spec.ts-snapshots/kV-changed-*.yaml. The page
  // rounds to `decimals`; the tool rounds to 4, so allow both roundings.
  it.each([
    ['max shooter speed', (r: Result) => r.maxShooterSpeed, 5784, 0, 'rpm'],
    ['spin-up time', (r: Result) => r.spinUp.time, 0.06, 3, 's'],
    ['recovery time', (r: Result) => r.recoveryTime, 0.016, 3, 's'],
    ['effective MOI', (r: Result) => r.effectiveMoi, 2, 3, 'in2*lbs'],
    // The page shows kV in V*s/rotation.
    [
      'kV',
      (r: Result) => ({
        ...r.feedforward.kV,
        value: r.feedforward.kV.value * 2 * Math.PI,
      }),
      0.124,
      3,
      'V*s/rad',
    ],
    ['feedback kP', (r: Result) => r.feedbackKP, 0.009, 4, 'V*s/rad'],
    ['exit velocity', (r: Result) => r.shot.exitVelocity, 19.393, 3, 'ft/s'],
    ['ball spin', (r: Result) => r.shot.spinRate, 889, 0, 'rpm'],
    ['energy to ball', (r: Result) => r.shot.energyToBall, 5.547, 3, 'J'],
    ['speed drop', (r: Result) => r.shot.speedDrop, 778, 0, 'rpm'],
    ['post-shot speed', (r: Result) => r.shot.postShotSpeed, 2222, 0, 'rpm'],
  ] as const)(
    'matches the page default %s',
    async (_, pick, expected, decimals, unit) => {
      const { value, unit: actualUnit } = pick(await defaults);
      expect(actualUnit).toBe(unit);
      expect(Math.abs(value - expected)).toBeLessThanOrEqual(
        0.5 * 10 ** -decimals + 0.5e-4,
      );
    },
  );

  it('returns a short spin-up curve that ends at the target speed', async () => {
    const result = await run({ optimize: false });
    const { samples } = result.spinUp;
    expect(samples.length).toBeGreaterThan(2);
    expect(samples.length).toBeLessThanOrEqual(21);
    expect(samples[0]?.time).toBeLessThan(0.01);
    expect(samples.at(-1)?.speedRpm).toBeCloseTo(3000, -2);
  });

  it('recommends a configuration that spins up no slower than the input', async () => {
    const result = await run({ optimize: true });
    expect(result.optimization).not.toBeNull();
    expect(result.optimization?.spinUpTime.value).toBeLessThanOrEqual(
      result.spinUp.time.value,
    );
    expect(result.optimization?.reduction).toBeGreaterThan(0);
  });

  it('caps the target at the shooter free speed and says so', async () => {
    const result = await run({ targetSpeedRpm: 9000, optimize: false });
    expect(result.targetSpeedUsed.value).toBeCloseTo(5784, 0);
    expect(result.warnings.join(' ')).toContain('free speed');
  });

  it('reports a target it cannot reach in time', async () => {
    const result = await run({
      motor: { name: 'NEO', quantity: 1 },
      statorLimitAmps: 5,
      supplyLimitAmps: 5,
      shooter: {
        diameter: { value: 4, unit: 'in' },
        weight: { value: 1, unit: 'lb' },
        moi: { value: 10000, unit: 'lb*in^2' },
      },
      optimize: false,
    });
    expect(result.spinUp.reachedTarget).toBe(false);
    expect(result.warnings.join(' ')).toContain('did not reach');
  });

  it('accounts for a geared flywheel in the combined MOI', async () => {
    const plain = await run({ optimize: false });
    const withFlywheel = await run({
      flywheel: {
        diameter: { value: 4, unit: 'in' },
        weight: { value: 1.5, unit: 'lb' },
        shooterTurnsPerFlywheelTurn: 1,
      },
      optimize: false,
    });
    // A 1.5 lb, 4 in disk adds 3 in2*lbs at 1:1.
    expect(withFlywheel.effectiveMoi.value).toBeCloseTo(5, 3);
    expect(withFlywheel.spinUp.time.value).toBeGreaterThan(
      plain.spinUp.time.value,
    );
  });

  it('links to the page with the same setup', async () => {
    const result = await run({
      motor: { name: 'NEO Vortex', quantity: 1 },
      reduction: 0.5,
      targetSpeedRpm: 4000,
      optimize: false,
    });
    const url = new URL(result.link);
    expect(url.pathname).toBe(flywheelCalculator.path);
    expect(JSON.parse(url.searchParams.get('motor') ?? '')).toEqual({
      name: 'NEO Vortex',
      quantity: 1,
    });
    expect(url.searchParams.get('shooterTargetSpeed')).toContain('4000');
    expect(url.searchParams.get('ratio')).toContain('Step-up');
  });

  it.each([
    [
      'an unknown motor',
      { motor: { name: 'Warp Drive', quantity: 1 } },
      z.ZodError,
    ],
    ['zero efficiency', { efficiencyPercent: 0 }, z.ZodError],
    [
      'a zero custom MOI',
      {
        shooter: {
          diameter: { value: 4, unit: 'in' },
          weight: { value: 1, unit: 'lb' },
          moi: { value: 0, unit: 'lb*in^2' },
        },
      },
      ToolInputError,
    ],
  ])('rejects %s', async (_, input, errorType) => {
    await expect(run({ ...input, optimize: false })).rejects.toBeInstanceOf(
      errorType,
    );
  });

  it('rejects a weightless shooter as a tool error, not zeros', async () => {
    await expect(
      run({
        shooter: {
          diameter: { value: 4, unit: 'in' },
          weight: { value: 0, unit: 'lb' },
        },
        optimize: false,
      }),
    ).rejects.toBeInstanceOf(ToolInputError);
  });
});
