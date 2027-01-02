import { describe, expect, it } from 'vitest';

import { formatUnit } from '~/lib/formatUnit';

describe('formatUnit', () => {
  it.each([
    ['V*s^2/m', 'V·s²/m'],
    // js-quantities drops the caret from units it has parsed.
    ['in/s2', 'in/s²'],
    ['in2*lbs', 'in²·lbs'],
    ['cm^3', 'cm³'],
    ['ft/s', 'ft/s'],
    ['rpm', 'rpm'],
  ])('shows %s as %s', (unit, shown) => {
    expect(formatUnit(unit)).toBe(shown);
  });
});
