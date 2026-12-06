// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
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

describe('ThemeToggle', () => {
  it('offers dark mode while light', () => {
    render(<ThemeToggle />);
    expect(
      screen.getByRole('button', { name: 'Switch to dark mode' }),
    ).toBeDefined();
  });

  it('offers light mode while dark', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    render(<ThemeToggle />);
    expect(
      screen.getByRole('button', { name: 'Switch to light mode' }),
    ).toBeDefined();
  });

  it('turns the document dark when clicked', async () => {
    render(<ThemeToggle />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Switch to dark mode' }),
    );
    expect(document.documentElement.className).toBe('dark');
  });

  it('offers light mode after switching to dark', async () => {
    render(<ThemeToggle />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Switch to dark mode' }),
    );
    expect(
      screen.getByRole('button', { name: 'Switch to light mode' }),
    ).toBeDefined();
  });
});
