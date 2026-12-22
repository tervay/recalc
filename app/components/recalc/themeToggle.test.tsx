// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeToggle } from '~/components/recalc/themeToggle';
import { THEME_STORAGE_KEY } from '~/lib/theme';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn<
      (query: string) => {
        matches: boolean;
        addEventListener: () => void;
        removeEventListener: () => void;
      }
    >(() => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function chooseTheme(name: string) {
  await userEvent.click(screen.getByRole('button', { name: 'Change theme' }));
  await userEvent.click(await screen.findByRole('menuitemradio', { name }));
}

describe('ThemeToggle', () => {
  it('marks the current theme in the menu', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole('button', { name: 'Change theme' }));
    const dark = await screen.findByRole('menuitemradio', { name: 'Dark' });
    expect(dark.getAttribute('aria-checked')).toBe('true');
  });

  it('turns the document dark when Dark is chosen', async () => {
    render(<ThemeToggle />);
    await chooseTheme('Dark');
    expect(document.documentElement.className).toBe('dark');
  });

  it('turns the document starry when Starry is chosen', async () => {
    render(<ThemeToggle />);
    await chooseTheme('Starry');
    expect(document.documentElement.className).toBe('dark starry');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('starry');
  });

  it('turns the document catppuccin when Catppuccin is chosen', async () => {
    render(<ThemeToggle />);
    await chooseTheme('Catppuccin');
    expect(document.documentElement.className).toBe('dark catppuccin');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('catppuccin');
  });

  it('closes the menu after a theme is chosen', async () => {
    render(<ThemeToggle />);
    await chooseTheme('Dark');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('returns to light when Light is chosen', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'starry');
    render(<ThemeToggle />);
    await chooseTheme('Light');
    expect(document.documentElement.className).toBe('light');
  });
});
