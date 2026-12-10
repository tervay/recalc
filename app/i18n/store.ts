import { getT, type TranslateFn } from '~/i18n/i18n';
import {
  DEFAULT_LOCALE,
  readLocalePreference,
  type Locale,
  writeLocaleCookie,
} from '~/i18n/locale';

/**
 * Client-side locale store.
 *
 * ReCalc is a prerendered SPA: the HTML for every route is baked at build time
 * and there is no server to read a cookie per request. The build therefore
 * always emits the default locale (English, identical to the existing copy) and
 * the browser applies a previously chosen community translation after
 * hydration.
 *
 * The store is a module singleton rather than React state because route
 * `meta()` functions and other non-React code need the same locale.
 */
let currentLocale: Locale = DEFAULT_LOCALE;

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Initial (and prerendered) locale: always the default catalog. */
function getServerSnapshot(): Locale {
  return DEFAULT_LOCALE;
}

function getSnapshot(): Locale {
  return currentLocale;
}

export { subscribe, getServerSnapshot, getSnapshot };

/** The locale the UI is currently rendering in. */
export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  if (currentLocale === locale) {
    return;
  }
  currentLocale = locale;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
  for (const listener of listeners) {
    listener();
  }
}

/** Apply the persisted preference / `?lng=` override after hydration. */
export function applyLocalePreference(): boolean {
  const preferred = readLocalePreference();
  if (preferred === currentLocale) {
    return false;
  }
  setLocale(preferred);
  return true;
}

/** Persist and apply an explicit language choice. */
export function setLocalePreference(locale: Locale): void {
  writeLocaleCookie(locale);
  setLocale(locale);
}

/** Translator bound to the locale currently on screen. */
export function getRuntimeT(): TranslateFn {
  return getT(currentLocale);
}
