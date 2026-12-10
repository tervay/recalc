import { setLocale } from '~/i18n/store';

/**
 * Vitest setup: components rendered without a router resolve messages through
 * the module-level locale store, so pin it to English here. English is the
 * identity map of the message keys, so unit tests that assert upstream UI text
 * keep working unchanged.
 */
setLocale('en');
