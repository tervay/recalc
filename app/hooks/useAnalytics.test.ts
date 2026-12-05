// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAnalytics } from '~/hooks/useAnalytics';
import { getAnalytics } from '~/lib/analytics';
import type { TrackFn } from '~/lib/copyLink';

vi.mock('~/lib/analytics', () => ({
  getAnalytics: vi.fn<typeof getAnalytics>(),
}));

const getAnalyticsMock = vi.mocked(getAnalytics);

afterEach(() => {
  vi.resetAllMocks();
});

describe('useAnalytics', () => {
  it('forwards typed events to the analytics client', () => {
    const track = vi.fn<TrackFn>();
    getAnalyticsMock.mockReturnValue({ track, destroy: vi.fn<() => void>() });

    const { result } = renderHook(() => useAnalytics());
    result.current.track('copy-link', { calculator: 'Belt', motor: 'NEO' });

    expect(track).toHaveBeenCalledWith('copy-link', {
      calculator: 'Belt',
      motor: 'NEO',
    });
  });

  it('does nothing when analytics is disabled', () => {
    getAnalyticsMock.mockReturnValue(null);

    const { result } = renderHook(() => useAnalytics());
    expect(() =>
      result.current.track('copy-link', { calculator: 'Belt' }),
    ).not.toThrow();
  });

  it('rejects unknown events and malformed props at compile time', () => {
    getAnalyticsMock.mockReturnValue(null);
    const { result } = renderHook(() => useAnalytics());

    // @ts-expect-error unknown event name
    result.current.track('nope');
    // @ts-expect-error missing required calculator prop
    result.current.track('copy-link', { motor: 'NEO' });
    expect(getAnalyticsMock).toHaveBeenCalled();
  });
});
