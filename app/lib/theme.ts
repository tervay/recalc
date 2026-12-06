import * as z from 'zod';

export const THEME_STORAGE_KEY = 'vite-ui-theme';

export const zThemeSchema = z.enum(['light', 'dark']);

export type Theme = z.infer<typeof zThemeSchema>;

export const THEME_COLORS: Record<Theme, string> = {
  light: '#006eb6',
  dark: '#0b4f80',
};

export function parseStoredTheme(raw: string | null): Theme | null {
  const parsed = zThemeSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function resolveTheme(
  stored: Theme | null,
  prefersDark: boolean,
): Theme {
  return stored ?? (prefersDark ? 'dark' : 'light');
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme]);
}

export const themeInitScript = `(() => {
  let theme = null;
  try {
    theme = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  } catch {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.classList.add(theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ${JSON.stringify(THEME_COLORS)}[theme]);
})();`;
