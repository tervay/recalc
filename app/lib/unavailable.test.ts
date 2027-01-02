import { describe, expect, it } from 'vitest';

import { unavailableTime } from '~/lib/unavailable';

describe('unavailableTime', () => {
  it('shows the time of a run that ends at its goal', () => {
    expect(
      unavailableTime([{ success: false }, { success: true }]),
    ).toBeUndefined();
  });

  it('says so when a run ends without reaching its goal', () => {
    expect(unavailableTime([{ success: true }, { success: false }])).toBe(
      'Not reached',
    );
  });

  it('shows a dash when there is no run', () => {
    expect(unavailableTime([])).toBe('—');
  });
});
