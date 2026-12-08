import { createInstance, type i18n, type Resource } from 'i18next';

import { DEFAULT_LOCALE, type Locale } from '~/i18n/locale';
import { type MessageKey, zhCN } from '~/i18n/messages/zh-CN';

export type { MessageKey };

export type TranslateVars = Readonly<Record<string, string | number>>;

export type TranslateFn = (key: MessageKey, vars?: TranslateVars) => string;

/**
 * English is the source language of the UI, so its catalog is the identity
 * map of the Chinese keys: every key is already the English sentence.
 * Generating it keeps the two catalogs from drifting and lets interpolation
 * (`{{count}}`, `{{name}}`, ...) work in English as well as Chinese.
 */
const en: Record<string, string> = Object.fromEntries(
  Object.keys(zhCN).map((key) => [key, key]),
);

const resources: Resource = {
  'zh-CN': { translation: zhCN },
  en: { translation: en },
};

const instances = new Map<Locale, i18n>();

function getInstance(locale: Locale): i18n {
  const cached = instances.get(locale);
  if (cached !== undefined) {
    return cached;
  }

  const instance = createInstance();
  // Resources are bundled and `initImmediate` is off, so this initializes
  // synchronously: no Suspense boundary and nothing to wait for during
  // prerendering.
  void instance.init({
    lng: locale,
    fallbackLng: false,
    resources,
    // UI copy is keyed by the English sentence itself, so dots and colons in a
    // key (`1.5 in`, `Note: ...`) are literal characters, not path separators.
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    // i18next v25 renamed `initImmediate` to `initAsync`; `false` means the
    // bundled resources are applied synchronously during init.
    initAsync: false,
  });
  instances.set(locale, instance);
  return instance;
}

/**
 * i18next's `t` is typed against module-augmented resource shapes; our catalog
 * is a flat map keyed by whole sentences, so narrow it to the signature the
 * app uses. The cast is confined to this one adapter.
 */
type RawTranslateFn = (key: string, vars?: TranslateVars) => string;

const translators = new Map<Locale, TranslateFn>();

/** A locale-bound translate function for code outside React. */
export function getT(locale: Locale): TranslateFn {
  const cached = translators.get(locale);
  if (cached !== undefined) {
    return cached;
  }
  const raw = getInstance(locale).t as unknown as RawTranslateFn;
  const translate: TranslateFn = (key, vars) => raw(key, vars);
  translators.set(locale, translate);
  return translate;
}

/** Non-React fallback: the default locale's translator. */
export const translate: TranslateFn = getT(DEFAULT_LOCALE);
