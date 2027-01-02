// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  OptimalConfigGrid,
  timeShade,
} from '~/components/recalc/optimalConfigGrid';
import type { ConfigOptResult } from '~/lib/math/optimizerUtils';

afterEach(cleanup);

describe('timeShade', () => {
  it('spreads clearly different times across the whole scale', () => {
    const times = [0.5, 0.75, 1];
    expect(times.map((t) => timeShade(t, times))).toEqual([0, 0.5, 1]);
  });

  it('keeps nearly tied times in the fastest shade', () => {
    // Shades change every 0.2.
    expect(timeShade(0.4, [0.39, 0.4])).toBeLessThan(0.2);
  });

  it('gives one shade to identical times, even zero', () => {
    expect(timeShade(0.3, [0.3, 0.3])).toBe(0);
    expect(timeShade(0, [0, 0])).toBe(0);
  });
});

describe('OptimalConfigGrid', () => {
  const cell = (supply: number, time: number): ConfigOptResult => ({
    statorLimitAmps: 80,
    supplyLimitAmps: supply,
    optimalRatio: 2,
    timeToGoalSeconds: time,
    peakCurrentAmps: supply,
    energyJoules: 40,
    success: true,
  });

  it('names the recommended cell and no other', () => {
    const recommended = cell(50, 0.4);
    render(
      <OptimalConfigGrid
        configOptResult={{
          recommended,
          allResults: [recommended, cell(60, 0.39)],
        }}
        userStatorAmps={80}
        userSupplyAmps={60}
        selectedCell={null}
        onSelectCell={() => {}}
      />,
    );
    const named = screen
      .getAllByTestId('optimal-config-cell')
      .filter((el) => el.textContent.includes('Recommended'));
    expect(named.map((el) => el.textContent)).toEqual([
      expect.stringContaining('0.40s'),
    ]);
  });
});
