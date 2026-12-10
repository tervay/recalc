# Internationalization

ReCalc ships one built-in locale (English, the default) plus an opt-in
Simplified Chinese catalog maintained by the community. This directory contains
the whole runtime; there is no build step for catalogs.

## Design

1. **English source sentences are the keys.** A catalog entry looks like
   `'Belt Calculator': '同步带计算器'`. The English catalog is generated as the
   identity map (`key -> key`), so the English experience is always exactly the
   upstream copy, interpolation works in both languages, and a string without a
   translation is a TypeScript error instead of a runtime fallback.
2. **English is the default and the prerendered language.** The site is a
   prerendered SPA (`ssr: false`), so the baked HTML, `<html lang>`, meta tags,
   and canonical URLs are English unless a visitor opts into another locale.
   A translation is opt-in via `?lng=zh-CN` or the navbar toggle, which
   persists the choice in a `recalc-locale` cookie.
3. **Small React surface.** `i18next` is used only as the translation engine
   (interpolation, pluralization, catalog lookup); the React integration is a
   ~30-line `useSyncExternalStore` adapter so there is no Suspense boundary and
   no hydration mismatch.

## Files

| File                              | Purpose                                                           |
| --------------------------------- | ----------------------------------------------------------------- |
| `locale.ts`                       | locale types, cookie read/write, `?lng=` preference               |
| `store.ts`                        | client locale singleton (`getLocale`, `setLocale`, `getRuntimeT`) |
| `i18n.ts`                         | i18next instances, `getT(locale)`, `MessageKey` type              |
| `react.tsx`                       | `useT()` / `useLocale()`                                          |
| `messages/zh-CN/`                 | Chinese catalog split per feature area                            |
| `messages/zh-CN/index.ts`         | merges fragments, exports `MessageKey`, conflict list             |
| `messages/zh-CN/messages.test.ts` | duplicate-key / empty-translation / placeholder checks            |

## Adding copy

```tsx
import { useT } from '~/i18n/react';

function Example() {
  const t = useT();
  return <span>{t('Belt Calculator')}</span>;
}
```

Route `meta()` and other non-React code use `getT(getLocale())`; the shared SEO
helpers (`buildMeta`, `buildWebPage`, `buildCalculatorApp`, `buildWebSite`)
take the locale explicitly so `og:locale` and JSON-LD `inLanguage` follow it.

Labels stored in data structures should hold a `MessageKey` and be translated
at render time rather than being hard-coded translations:

```tsx
const LINKS: { titleKey: MessageKey; url: string }[] = [
  { titleKey: 'Belt Calculator', url: '/belts' },
];
```

## Tests

- Vitest pins the store to English (`app/testSetup.ts`), so existing component
  tests keep asserting the upstream copy unchanged.
- Playwright runs the English UI by default; `playwright-tests/i18n.spec.ts`
  covers the default locale, the navbar toggle, and `?lng=zh-CN`.
- `messages.test.ts` fails on conflicting duplicate keys across fragments,
  empty translations, and placeholder mismatches.
