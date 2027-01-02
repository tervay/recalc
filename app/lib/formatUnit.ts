/** A unit as people write it: `V*s^2/m` and `in/s2` become `V·s²/m` and `in/s²`. */
export function formatUnit(unit: string): string {
  return unit
    .replaceAll('*', '·')
    .replace(/(?<=[a-z])\^?([23])/gi, (_, power) =>
      power === '2' ? '²' : '³',
    );
}
