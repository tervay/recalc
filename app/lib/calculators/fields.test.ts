import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { measurement, motor, number, ratio } from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

const length = measurement(new Measurement(24, 'in'), {
  label: 'Arm Length',
  min: 0,
  minExclusive: true,
});

describe('measurement field', () => {
  it('offers the same units as the page dropdown', () => {
    const json = z.toJSONSchema(length.schema(), { io: 'input' });
    expect(JSON.stringify(json)).toContain(
      JSON.stringify(['in', 'ft', 'mm', 'cm', 'm']),
    );
  });

  it('lists a default unit the page dropdown leaves out', () => {
    const speed = measurement(new Measurement(40, 'deg/s'), { label: 'Q' });
    const parsed = speed.schema().parse({ value: 1, unit: 'deg/s' });
    expect(parsed.to('deg/s').scalar).toBe(1);
  });

  it('defaults to the page default', () => {
    expect(length.schema().parse(undefined).eq(new Measurement(24, 'in'))).toBe(
      true,
    );
  });

  it('parses into a Measurement in the unit given', () => {
    const parsed = length.schema().parse({ value: 2, unit: 'ft' });
    expect(parsed.to('in').scalar).toBeCloseTo(24);
  });

  it('rejects a unit of another kind', () => {
    expect(() => length.schema().parse({ value: 2, unit: 'lbs' })).toThrow(
      'Invalid option',
    );
  });

  it.each([0, -1])('rejects %d below an exclusive minimum', (value) => {
    expect(() => length.schema().parse({ value, unit: 'mm' })).toThrow(
      'greater than 0',
    );
    expect(length.validate(new Measurement(value, 'mm'))).toContain(
      'greater than 0',
    );
  });

  it('checks the minimum in the default unit', () => {
    const angle = measurement(new Measurement(10, 'deg'), {
      label: 'Angle',
      min: 5,
    });
    expect(angle.validate(new Measurement(0.1, 'rad'))).toBeUndefined();
    expect(angle.validate(new Measurement(0.05, 'rad'))).toContain('5 deg');
  });

  // The linear page lets people type a speed in motor rotations per second.
  it('does not check a value in a unit of another kind', () => {
    const speed = measurement(new Measurement(2, 'm/s'), {
      label: 'Speed',
      min: 0,
      minExclusive: true,
    });
    expect(speed.validate(new Measurement(0, 'rpm'))).toBeUndefined();
  });

  it('carries the description and the agent note to the schema', () => {
    const load = measurement(new Measurement(5, 'lb'), {
      label: 'Load',
      description: 'The weight of the load.',
      agentNote: 'Modeled as a point mass.',
    });
    expect(z.toJSONSchema(load.schema(), { io: 'input' }).description).toBe(
      'The weight of the load. Modeled as a point mass.',
    );
  });
});

describe('number field', () => {
  const efficiency = number(100, {
    label: 'Efficiency',
    min: 0,
    minExclusive: true,
    max: 100,
  });

  it('defaults to the page default', () => {
    expect(efficiency.schema().parse(undefined)).toBe(100);
  });

  it.each([0, 101])('rejects %d', (value) => {
    expect(() => efficiency.schema().parse(value)).toThrow('Too');
    expect(efficiency.validate(value)).toBeDefined();
  });

  it('accepts a value inside the bounds', () => {
    expect(efficiency.validate(50)).toBeUndefined();
  });
});

describe('motor field', () => {
  const field = motor(Motor.KrakenX60sFOC(1), { label: 'Motor' });

  it('parses a name and quantity into a Motor', () => {
    const parsed = field.schema().parse({ name: 'NEO', quantity: 2 });
    expect(parsed.identifier).toBe('NEO');
    expect(parsed.quantity).toBe(2);
  });

  it('rejects zero motors', () => {
    expect(() => field.schema().parse({ name: 'NEO', quantity: 0 })).toThrow(
      'Too small',
    );
    expect(field.validate(Motor.fromName('NEO', 0))).toBeDefined();
  });
});

describe('ratio field', () => {
  const field = ratio(new Ratio(100, RatioType.REDUCTION), { label: 'Ratio' });

  it('reads turns above 1 as a reduction and below 1 as a step-up', () => {
    expect(field.schema().parse(50).eq(new Ratio(50))).toBe(true);
    expect(field.schema().parse(0.5).eq(new Ratio(2, RatioType.STEP_UP))).toBe(
      true,
    );
  });

  it('rejects a zero ratio', () => {
    expect(() => field.schema().parse(0)).toThrow('Too small');
    expect(field.validate(new Ratio(0))).toBeDefined();
  });
});
