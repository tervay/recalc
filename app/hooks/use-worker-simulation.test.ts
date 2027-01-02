// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useWorkerSimulation } from '~/hooks/use-worker-simulation';

/** Renders the hook with runs that settle only when the test says so. */
function renderSimulation() {
  const runs = new Map<string, PromiseWithResolvers<string>>();
  const { result, rerender } = renderHook(
    ({ id }) =>
      useWorkerSimulation(id, async () => {
        const run = Promise.withResolvers<string>();
        runs.set(id, run);
        return run.promise;
      }),
    { initialProps: { id: 'a' } },
  );
  const finish = (id: string) =>
    act(async () => {
      runs.get(id)?.resolve(`result ${id}`);
      await runs.get(id)?.promise;
    });
  const fail = (id: string) =>
    act(async () => {
      runs.get(id)?.reject(new Error('boom'));
      await runs.get(id)?.promise.catch(() => {});
    });
  return { result, rerender, finish, fail };
}

describe('useWorkerSimulation', () => {
  it('has no data before the first run finishes', () => {
    const { result } = renderSimulation();
    expect(result.current).toEqual({
      data: null,
      isLoading: true,
      isStale: false,
    });
  });

  it('keeps the last result, marked stale, while new inputs run', async () => {
    const { result, rerender, finish } = renderSimulation();
    await finish('a');
    expect(result.current).toEqual({
      data: 'result a',
      isLoading: false,
      isStale: false,
    });

    rerender({ id: 'b' });
    expect(result.current).toEqual({
      data: 'result a',
      isLoading: true,
      isStale: true,
    });

    await finish('b');
    expect(result.current).toEqual({
      data: 'result b',
      isLoading: false,
      isStale: false,
    });
  });

  it('drops the last result when the new run fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result, rerender, finish, fail } = renderSimulation();
    await finish('a');
    rerender({ id: 'b' });
    await fail('b');
    await waitFor(() =>
      expect(result.current).toEqual({
        data: null,
        isLoading: false,
        isStale: false,
      }),
    );
  });
});
