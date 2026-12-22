import * as z from 'zod';

export const THEME_STORAGE_KEY = 'vite-ui-theme';

export const zThemeSchema = z.enum(['light', 'dark', 'starry', 'catppuccin']);

export type Theme = z.infer<typeof zThemeSchema>;

export const THEME_COLORS: Record<Theme, string> = {
  light: '#006eb6',
  dark: '#0b4f80',
  starry: '#16161e',
  catppuccin: '#11111b',
};

// Starry and Catppuccin are dark themes with their own palettes, so they keep
// the dark class and every `dark:` variant still applies.
export function themeClasses(theme: Theme): string[] {
  return theme === 'starry' || theme === 'catppuccin'
    ? ['dark', theme]
    : [theme];
}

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
  const classes = themeClasses(theme);
  for (const name of zThemeSchema.options) {
    root.classList.toggle(name, classes.includes(name));
  }
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme]);
}

export const themeInitScript = `(() => {
  let theme = null;
  try {
    theme = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  } catch {}
  const classes = ${JSON.stringify(Object.fromEntries(zThemeSchema.options.map((theme) => [theme, themeClasses(theme)])))};
  if (!Object.prototype.hasOwnProperty.call(classes, theme)) {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.classList.add(...classes[theme]);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ${JSON.stringify(THEME_COLORS)}[theme]);
})();`;
