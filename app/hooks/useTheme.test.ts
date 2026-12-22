// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { useTheme as UseTheme } from '~/hooks/useTheme';
import { THEME_STORAGE_KEY } from '~/lib/theme';

type ChangeHandler = () => void;

function mockMediaQueries({
  dark,
  reducedMotion = false,
}: {
  dark: boolean;
  reducedMotion?: boolean;
}) {
  const handlers = new Set<ChangeHandler>();
  const darkQuery = {
    matches: dark,
    addEventListener: vi.fn<(_event: string, handler: ChangeHandler) => void>(
      (_event, handler) => {
        handlers.add(handler);
      },
    ),
    removeEventListener: vi.fn<
      (_event: string, handler: ChangeHandler) => void
    >((_event, handler) => {
      handlers.delete(handler);
    }),
  };
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn<(query: string) => unknown>((query) =>
      query === '(prefers-color-scheme: dark)'
        ? darkQuery
        : { matches: reducedMotion },
    ),
  });
  return {
    handlers,
    setDark(matches: boolean) {
      darkQuery.matches = matches;
      for (const handler of handlers) handler();
    },
  };
}

let useTheme: typeof UseTheme;
const html = () => document.documentElement;

beforeEach(async () => {
  vi.resetModules();
  ({ useTheme } = await import('~/hooks/useTheme'));
  localStorage.clear();
  html().className = '';
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    writable: true,
    value: undefined,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useTheme', () => {
  it('follows a dark OS without a stored theme', () => {
    mockMediaQueries({ dark: true });
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('dark');
  });

  it('follows a light OS without a stored theme', () => {
    mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
  });

  it('prefers a stored theme over the OS', () => {
    mockMediaQueries({ dark: true });
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
  });

  it('restores the theme class when React resets the document on mount', () => {
    mockMediaQueries({ dark: true });
    renderHook(() => useTheme());
    expect(html().className).toBe('dark');
  });

  it('follows a live OS change without a stored theme', () => {
    const media = mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    act(() => media.setDark(true));
    expect(result.current.theme).toBe('dark');
  });

  it('applies a live OS change to the document', () => {
    const media = mockMediaQueries({ dark: false });
    renderHook(() => useTheme());
    act(() => media.setDark(true));
    expect(html().className).toBe('dark');
  });

  it('ignores an OS change once a theme is stored', () => {
    const media = mockMediaQueries({ dark: false });
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const { result } = renderHook(() => useTheme());
    act(() => media.setDark(true));
    expect(result.current.theme).toBe('light');
  });

  it('stops listening to the OS on unmount', () => {
    const media = mockMediaQueries({ dark: false });
    const { unmount } = renderHook(() => useTheme());
    unmount();
    expect(media.handlers.size).toBe(0);
  });

  it('switches to the chosen theme', () => {
    mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('dark'));
    expect(result.current.theme).toBe('dark');
  });

  it('switches to starry', () => {
    mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('starry'));
    expect(result.current.theme).toBe('starry');
  });

  it('persists the chosen theme', () => {
    mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('starry'));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('starry');
  });

  it('restores a stored starry theme', () => {
    mockMediaQueries({ dark: false });
    localStorage.setItem(THEME_STORAGE_KEY, 'starry');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('starry');
  });

  it('applies the chosen theme to the document', () => {
    mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('starry'));
    expect(html().className).toBe('dark starry');
  });

  it('keeps the chosen theme when storage writes are denied', () => {
    mockMediaQueries({ dark: false });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'QuotaExceededError');
    });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('dark'));
    expect(result.current.theme).toBe('dark');
  });

  it('follows the OS when storage reads are denied', () => {
    mockMediaQueries({ dark: true });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('dark');
  });

  it('picks up a theme chosen in another tab', () => {
    mockMediaQueries({ dark: false });
    const { result } = renderHook(() => useTheme());
    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      window.dispatchEvent(
        new StorageEvent('storage', { key: THEME_STORAGE_KEY }),
      );
    });
    expect(result.current.theme).toBe('dark');
  });

  it('cross-fades the theme change with a view transition when motion is allowed', () => {
    mockMediaQueries({ dark: false });
    const startViewTransition = vi.fn<(update: () => void) => void>(
      (update) => {
        update();
      },
    );
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: startViewTransition,
    });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('dark'));
    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });

  it('skips the view transition under reduced motion', () => {
    mockMediaQueries({ dark: false, reducedMotion: true });
    const startViewTransition = vi.fn<(update: () => void) => void>();
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: startViewTransition,
    });
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('dark'));
    expect(startViewTransition).not.toHaveBeenCalled();
  });
});
