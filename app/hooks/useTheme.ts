import { useSyncExternalStore } from 'react';

import {
  THEME_STORAGE_KEY,
  type Theme,
  applyTheme,
  parseStoredTheme,
  resolveTheme,
} from '~/lib/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const listeners = new Set<() => void>();
let unsavedTheme: Theme | null = null;

function readStoredTheme(): Theme | null {
  try {
    return parseStoredTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

function currentTheme(): Theme {
  return resolveTheme(
    unsavedTheme ?? readStoredTheme(),
    window.matchMedia(DARK_QUERY).matches,
  );
}

function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    unsavedTheme = null;
  } catch {
    unsavedTheme = theme;
  }
}

function subscribe(onChange: () => void) {
  const darkQuery = window.matchMedia(DARK_QUERY);
  const sync = () => {
    applyTheme(currentTheme());
    onChange();
  };
  applyTheme(currentTheme());
  listeners.add(onChange);
  darkQuery.addEventListener('change', sync);
  window.addEventListener('storage', sync);
  return () => {
    listeners.delete(onChange);
    darkQuery.removeEventListener('change', sync);
    window.removeEventListener('storage', sync);
  };
}

function withViewTransition(update: () => void) {
  if (
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  ) {
    update();
    return;
  }
  document.startViewTransition(update);
}

function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  storeTheme(next);
  withViewTransition(() => {
    applyTheme(next);
    for (const listener of listeners) listener();
  });
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribe,
    currentTheme,
    (): Theme => 'light',
  );
  return { theme, toggleTheme };
}
