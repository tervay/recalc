import type { MetaDescriptor } from 'react-router';

import type { Locale } from '~/i18n/locale';

/**
 * Central SEO configuration. This is the single source of truth for the
 * production origin and the shared meta-tag builder — every route's meta()
 * should go through buildMeta() rather than hand-rolling title/description/
 * canonical/OG/Twitter tags.
 */
export const BASE_URL = 'https://reca.lc';
export const SITE_NAME = 'ReCalc';
export const OG_IMAGE = `${BASE_URL}/og-image.png`;

/** Open Graph expects `language_TERRITORY`, unlike the BCP 47 locale tags. */
const OG_LOCALES: Record<Locale, string> = {
  'zh-CN': 'zh_CN',
  en: 'en_US',
};

/** Resolves a route path (e.g. "/flywheel") to an absolute production URL. */
export function pageUrl(path: string): string {
  if (path === '/') return BASE_URL;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}${normalized}`;
}

export function calcTitle(page: string): string {
  return `${SITE_NAME} | ${page} | FRC & FTC`;
}

interface BuildMetaOpts {
  /** Route path, e.g. "/flywheel". Used for canonical + og:url. */
  path: string;
  /** Browser tab title. Calculator pages should use calcTitle(). */
  title: string;
  description: string;
  /** Locale the title and description are written in. */
  locale: Locale;
  ogType?: 'website' | 'article';
}

/**
 * Builds the standard set of meta tags for a route: title, description,
 * canonical link, Open Graph, and Twitter card. Callers append any
 * page-specific `script:ld+json` entries after spreading this.
 */
export function buildMeta({
  path,
  title,
  description,
  locale,
  ogType = 'website',
}: BuildMetaOpts): MetaDescriptor[] {
  const url = pageUrl(path);

  return [
    { title },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: url },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:type', content: ogType },
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:locale', content: OG_LOCALES[locale] },
    { property: 'og:image', content: OG_IMAGE },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: OG_IMAGE },
  ];
}
