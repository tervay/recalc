import { useSyncExternalStore } from 'react';

import { getT, type TranslateFn } from '~/i18n/i18n';
import type { Locale } from '~/i18n/locale';
import { getServerSnapshot, getSnapshot, subscribe } from '~/i18n/store';

/** The locale currently rendered, re-rendering subscribers when it changes. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Translate into the locale currently rendered. */
export function useT(): TranslateFn {
  return getT(useLocale());
}
