import { describe, expect, it } from 'vitest';

import Measurement from '~/lib/models/Measurement';
import { noFitReason } from '~/lib/noFit';

const inches = (n: number) => new Measurement(n, 'in');

describe('noFitReason', () => {
  const wheels = {
    pitchDiameters: [inches(12.5322), inches(1.5038)],
    wheels: 'pulleys',
    loop: 'belt',
  } satisfies Omit<Parameters<typeof noFitReason>[0], 'target'>;

  it('gives a distance that clears overlapping pulleys, rounded up', () => {
    expect(noFitReason({ ...wheels, target: inches(5) })).toContain(
      'at least 7.018 in',
    );
    expect(
      noFitReason({
        ...wheels,
        pitchDiameters: [inches(1.0001), inches(1)],
        target: inches(0.5),
      }),
    ).toContain('at least 1.001 in');
  });

  it('answers in the unit the target was typed in', () => {
    expect(
      noFitReason({ ...wheels, target: new Measurement(100, 'mm') }),
    ).toContain('at least 178.258 mm');
  });

  it('blames the belt when the pulleys have room', () => {
    expect(noFitReason({ ...wheels, target: inches(7.1) })).toBe(
      'This belt would be too short to reach around both pulleys.',
    );
  });
});
