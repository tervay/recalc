/**
 * Locale types, persistence, and browser preference detection for the
 * bilingual UI.
 *
 * English (`en`) is the default and the language every page is prerendered in,
 * so the existing English experience is unchanged. The community Simplified
 * Chinese catalog (`zh-CN`) is opt-in: a visitor who picks it is remembered in
 * a `recalc-locale` cookie (or may force it for a single visit with
 * `?lng=zh-CN`), and the client applies that preference after hydration.
 */
export const SUPPORTED_LOCALES = ['en', 'zh-CN'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_COOKIE = 'recalc-locale';

/** One year, in seconds. */
const COOKIE_MAX_AGE = 31_536_000;

export function parseLocale(
  value: string | null | undefined,
): Locale | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  return SUPPORTED_LOCALES.find(
    (locale) => locale.toLowerCase() === normalized,
  );
}

/** The locale a language toggle switches to. */
export function otherLocale(locale: Locale): Locale {
  return locale === 'zh-CN' ? 'en' : 'zh-CN';
}

function readCookie(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (cookieHeader === null) {
    return undefined;
  }
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) {
      continue;
    }
    if (part.slice(0, separator).trim() !== name) {
      continue;
    }
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/**
 * The visitor's language choice: an explicit `?lng=` wins so a shared link can
 * open in a specific language, then the persisted cookie. Browsers are
 * deliberately not auto-detected so the default English experience never
 * changes silently.
 */
export function readLocalePreference(): Locale {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_LOCALE;
  }
  const fromQuery = parseLocale(
    new URL(window.location.href).searchParams.get('lng'),
  );
  if (fromQuery !== undefined) {
    return fromQuery;
  }
  return (
    parseLocale(readCookie(document.cookie, LOCALE_COOKIE)) ?? DEFAULT_LOCALE
  );
}

/** Persist the user's explicit language choice (browser only). */
export function writeLocaleCookie(locale: Locale): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
}
