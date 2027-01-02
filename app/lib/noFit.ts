import type Measurement from '~/lib/models/Measurement';

/**
 * Why no belt or chain could be placed at a target center distance. Below the
 * mean pitch diameter the two wheels overlap; past it, the loop itself is too
 * short to reach around both.
 */
export function noFitReason({
  target,
  pitchDiameters: [first, second],
  wheels,
  loop,
}: {
  target: Measurement;
  pitchDiameters: [Measurement, Measurement];
  wheels: 'pulleys' | 'sprockets';
  loop: 'belt' | 'chain';
}): string {
  const minimum = first.add(second).div(2).to(target.units());
  if (target.lt(minimum)) {
    // Rounded up, so typing the suggested distance is always enough.
    const shown = (Math.ceil(minimum.scalar * 1000) / 1000).toFixed(3);
    return `These ${wheels} overlap at this center distance. They need at least ${shown} ${target.units()}.`;
  }
  return `This ${loop} would be too short to reach around both ${wheels}.`;
}
