import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { motorsCalculator } from '~/lib/calculators/motors';
import { motors, motorsInputSchema } from '~/lib/mcp/tools/motors';
import Motor from '~/lib/models/Motor';

const run = async (input: object) => motors(motorsInputSchema.parse(input));

describe('motors tool', () => {
  // The page's comparison table shows these for CIM, from
  // playwright-tests/motors.spec.ts.
  it.each([
    [60, 65.4],
    [10, 60.2],
  ])(
    'matches the page max efficiency for CIM at %d A',
    async (amps, expected) => {
      const [cim] = (await run({ motor: 'CIM', currentDrawAmps: amps })).motors;
      expect(cim?.maxEfficiencyPercent).toBeCloseTo(expected, 1);
    },
  );

  it('reports the spec sheet values for the motor', async () => {
    const [kraken] = (await run({ motor: 'Kraken X60' })).motors;
    const spec = Motor.fromName('Kraken X60', 1);
    expect(kraken?.freeSpeed).toEqual({
      value: Number(spec.freeSpeed.to('rpm').scalar.toFixed(4)),
      unit: 'rpm',
    });
    expect(kraken?.stallTorque.unit).toBe('N*m');
    expect(kraken?.stallTorque.value).toBeCloseTo(
      spec.stallTorque.to('N*m').scalar,
      3,
    );
    expect(kraken?.stallCurrent.value).toBeCloseTo(
      spec.stallCurrent.to('A').scalar,
      3,
    );
  });

  it('caps peak power at a quarter of stall torque times free speed', async () => {
    const [neo] = (await run({ motor: 'NEO', currentDrawAmps: 1000 })).motors;
    const spec = Motor.fromName('NEO', 1);
    const ideal =
      (spec.stallTorque.to('N*m').scalar * spec.freeSpeed.to('rad/s').scalar) /
      4;
    expect(neo?.peakPower.unit).toBe('W');
    expect(neo?.peakPower.value).toBeCloseTo(ideal, 1);

    const [limited] = (await run({ motor: 'NEO', currentDrawAmps: 20 })).motors;
    expect(limited?.peakPower.value).toBeLessThan(ideal);
  });

  it('returns a short curve from stall toward free speed', async () => {
    const [motor] = (await run({})).motors;
    const curve = motor?.curve ?? [];
    expect(curve.length).toBeGreaterThan(2);
    expect(curve.length).toBeLessThanOrEqual(21);
    expect(curve[0]?.rpm).toBeLessThan(curve.at(-1)?.rpm ?? 0);
    expect(curve[0]?.torqueNm).toBeGreaterThan(curve.at(-1)?.torqueNm ?? 0);
  });

  it('keeps the curve current under the stator limit', async () => {
    const [motor] = (
      await run({ motor: 'Kraken X60', statorLimit: { value: 20, unit: 'A' } })
    ).motors;
    for (const row of motor?.curve ?? []) {
      expect(row.currentAmps).toBeLessThanOrEqual(20 + 1e-6);
    }
  });

  it('compares a second motor and links both', async () => {
    const result = await run({ motor: 'NEO', motorB: 'NEO Vortex' });
    expect(result.motors.map((m) => m.name)).toEqual(['NEO', 'NEO Vortex']);
    const url = new URL(result.link);
    expect(url.pathname).toBe(motorsCalculator.path);
    expect(url.searchParams.get('motor')).toBe('NEO');
    expect(url.searchParams.get('motorB')).toBe('NEO Vortex');
  });

  it.each([
    ['an unknown motor', { motor: 'Warp Drive' }],
    ['an unknown comparison motor', { motorB: 'Warp Drive' }],
    ['a zero stator voltage', { statorVoltage: { value: 0, unit: 'V' } }],
    ['a zero current draw', { currentDrawAmps: 0 }],
  ])('rejects %s', async (_, input) => {
    await expect(run(input)).rejects.toBeInstanceOf(z.ZodError);
  });
});
