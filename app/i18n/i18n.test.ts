import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getT } from '~/i18n/i18n';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  otherLocale,
  parseLocale,
  writeLocaleCookie,
} from '~/i18n/locale';
import {
  applyLocalePreference,
  getLocale,
  getRuntimeT,
  setLocale,
  setLocalePreference,
  subscribe,
} from '~/i18n/store';

describe('parseLocale', () => {
  it('accepts the supported locales case-insensitively', () => {
    expect(parseLocale('zh-CN')).toBe('zh-CN');
    expect(parseLocale('ZH-cn')).toBe('zh-CN');
    expect(parseLocale('en')).toBe('en');
  });

  it('rejects unsupported or missing values', () => {
    expect(parseLocale('fr')).toBeUndefined();
    expect(parseLocale('')).toBeUndefined();
    expect(parseLocale(null)).toBeUndefined();
    expect(parseLocale(undefined)).toBeUndefined();
  });
});

describe('otherLocale', () => {
  it('toggles between the two supported locales', () => {
    expect(otherLocale('zh-CN')).toBe('en');
    expect(otherLocale('en')).toBe('zh-CN');
  });
});

describe('getT', () => {
  it('translates keys to Chinese', () => {
    expect(getT('zh-CN')('Calculators')).toBe('计算器');
  });

  it('treats the English source sentence as its own translation', () => {
    expect(getT('en')('Calculators')).toBe('Calculators');
  });

  it('interpolates variables in both locales', () => {
    expect(getT('zh-CN')('{{year}} Q&A', { year: 2026 })).toBe('2026 问答');
    expect(getT('en')('{{year}} Q&A', { year: 2026 })).toBe('2026 Q&A');
  });
});

describe('locale store', () => {
  // The Vitest setup pins the store to English for component tests.
  beforeEach(() => {
    setLocale(DEFAULT_LOCALE);
  });

  it('renders in the default locale once reset', () => {
    expect(getLocale()).toBe(DEFAULT_LOCALE);
    expect(getRuntimeT()('Calculators')).toBe('Calculators');
  });

  it('notifies subscribers when the locale changes', () => {
    const listener = vi.fn<() => void>();
    const unsubscribe = subscribe(listener);

    setLocale('zh-CN');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getRuntimeT()('Calculators')).toBe('计算器');

    unsubscribe();
    setLocale('en');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not notify when the locale is set to its current value', () => {
    const listener = vi.fn<() => void>();
    const unsubscribe = subscribe(listener);

    setLocale(DEFAULT_LOCALE);
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
  });

  it('falls back to the default when no preference is stored', () => {
    setLocale('zh-CN');
    applyLocalePreference();
    expect(getLocale()).toBe(DEFAULT_LOCALE);
  });

  it('keeps the preference in memory even without a document', () => {
    setLocalePreference('zh-CN');
    expect(getLocale()).toBe('zh-CN');
  });
});

describe('writeLocaleCookie', () => {
  it('is a no-op without a document', () => {
    expect(() => {
      writeLocaleCookie('en');
    }).not.toThrow();
  });
});

describe('cookie name', () => {
  it('is the documented preference key', () => {
    expect(LOCALE_COOKIE).toBe('recalc-locale');
  });
});
