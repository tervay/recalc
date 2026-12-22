// @vitest-environment jsdom
import { runInNewContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyTheme,
  parseStoredTheme,
  resolveTheme,
  themeInitScript,
} from '~/lib/theme';

function mockPrefersDark(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn<(query: string) => { matches: boolean }>(() => ({ matches })),
  });
}

function runInitScript() {
  runInNewContext(themeInitScript, {
    document,
    localStorage,
    matchMedia: window.matchMedia,
  });
}

const html = () => document.documentElement;
const themeColorMeta = () =>
  document.querySelector('meta[name="theme-color"]')?.getAttribute('content');

beforeEach(() => {
  localStorage.clear();
  html().className = '';
  document.head.innerHTML = '<meta name="theme-color" content="initial">';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('parseStoredTheme', () => {
  it('accepts dark', () => {
    expect(parseStoredTheme('dark')).toBe('dark');
  });

  it('accepts light', () => {
    expect(parseStoredTheme('light')).toBe('light');
  });

  it('accepts starry', () => {
    expect(parseStoredTheme('starry')).toBe('starry');
  });

  it('accepts catppuccin', () => {
    expect(parseStoredTheme('catppuccin')).toBe('catppuccin');
  });

  it('treats the legacy system value as no preference', () => {
    expect(parseStoredTheme('system')).toBeNull();
  });

  it('treats an unknown value as no preference', () => {
    expect(parseStoredTheme('purple')).toBeNull();
  });

  it('treats a missing value as no preference', () => {
    expect(parseStoredTheme(null)).toBeNull();
  });
});

describe('resolveTheme', () => {
  it('uses a stored light theme on a dark OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('uses a stored dark theme on a light OS', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('follows a dark OS without a stored theme', () => {
    expect(resolveTheme(null, true)).toBe('dark');
  });

  it('follows a light OS without a stored theme', () => {
    expect(resolveTheme(null, false)).toBe('light');
  });
});

describe('applyTheme', () => {
  it('replaces the light class with the dark class', () => {
    html().classList.add('light');
    applyTheme('dark');
    expect(html().className).toBe('dark');
  });

  it('replaces the dark class with the light class', () => {
    html().classList.add('dark');
    applyTheme('light');
    expect(html().className).toBe('light');
  });

  it('applies starry on top of the dark class so dark variants still match', () => {
    html().classList.add('light');
    applyTheme('starry');
    expect(html().classList.contains('dark')).toBe(true);
    expect(html().classList.contains('starry')).toBe(true);
    expect(html().classList.contains('light')).toBe(false);
  });

  it('removes the starry class when switching to dark', () => {
    html().classList.add('dark', 'starry');
    applyTheme('dark');
    expect(html().className).toBe('dark');
  });

  it('sets the browser theme color for starry', () => {
    applyTheme('starry');
    expect(themeColorMeta()).toBe(THEME_COLORS.starry);
  });

  it('applies catppuccin on top of the dark class and drops starry', () => {
    html().classList.add('dark', 'starry');
    applyTheme('catppuccin');
    expect(html().className).toBe('dark catppuccin');
  });

  it('removes the catppuccin class when switching to dark', () => {
    html().classList.add('dark', 'catppuccin');
    applyTheme('dark');
    expect(html().className).toBe('dark');
  });

  it('sets the browser theme color for catppuccin', () => {
    applyTheme('catppuccin');
    expect(themeColorMeta()).toBe(THEME_COLORS.catppuccin);
  });

  it('sets the browser theme color to the dark navbar color', () => {
    applyTheme('dark');
    expect(themeColorMeta()).toBe(THEME_COLORS.dark);
  });

  it('does not throw when the theme color meta is missing', () => {
    document.head.innerHTML = '';
    expect(() => applyTheme('dark')).not.toThrow();
  });
});

describe('themeInitScript', () => {
  it('applies a stored dark theme on a light OS', () => {
    mockPrefersDark(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    runInitScript();
    expect(html().className).toBe('dark');
  });

  it('applies a stored light theme on a dark OS', () => {
    mockPrefersDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    runInitScript();
    expect(html().className).toBe('light');
  });

  it('applies a stored starry theme with the dark class', () => {
    mockPrefersDark(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'starry');
    runInitScript();
    expect(html().className).toBe('dark starry');
    expect(themeColorMeta()).toBe(THEME_COLORS.starry);
  });

  it('applies a stored catppuccin theme with the dark class', () => {
    mockPrefersDark(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'catppuccin');
    runInitScript();
    expect(html().className).toBe('dark catppuccin');
    expect(themeColorMeta()).toBe(THEME_COLORS.catppuccin);
  });

  it('follows a dark OS without a stored theme', () => {
    mockPrefersDark(true);
    runInitScript();
    expect(html().className).toBe('dark');
  });

  it('follows the OS when the legacy system value is stored', () => {
    mockPrefersDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'system');
    runInitScript();
    expect(html().className).toBe('dark');
  });

  it('follows the OS when storage access is denied', () => {
    mockPrefersDark(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    runInitScript();
    expect(html().className).toBe('dark');
  });

  it('sets the browser theme color for the applied theme', () => {
    mockPrefersDark(true);
    runInitScript();
    expect(themeColorMeta()).toBe(THEME_COLORS.dark);
  });
});
