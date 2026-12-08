import { getT } from '~/i18n/i18n';
import type { Locale } from '~/i18n/locale';
import { BASE_URL, SITE_NAME } from '~/lib/seo';

const WEBSITE_ID = `${BASE_URL}/#website`;

export function buildWebSite(locale: Locale) {
  const t = getT(locale);
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: BASE_URL,
    name: SITE_NAME,
    description: t(
      'A collaboration-focused mechanical design calculator for FIRST Robotics Competition teams.',
    ),
    inLanguage: locale,
  };
}

interface WebPageOpts {
  url: string;
  name: string;
  description: string;
  breadcrumbLabel?: string;
  locale: Locale;
  type?: 'WebPage' | 'AboutPage';
}

export function buildWebPage({
  url,
  name,
  description,
  breadcrumbLabel,
  locale,
  type = 'WebPage',
}: WebPageOpts) {
  const t = getT(locale);
  const base: Record<string, unknown> = {
    '@type': type,
    '@id': `${url}/#webpage`,
    url,
    name,
    description,
    inLanguage: locale,
    isPartOf: { '@id': WEBSITE_ID },
  };

  if (breadcrumbLabel !== undefined) {
    base.breadcrumb = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('Home'), item: BASE_URL },
        { '@type': 'ListItem', position: 2, name: breadcrumbLabel, item: url },
      ],
    };
  }

  return base;
}

interface CalculatorAppOpts {
  url: string;
  name: string;
  description: string;
  locale: Locale;
}

export function buildCalculatorApp({
  url,
  name,
  description,
  locale,
}: CalculatorAppOpts) {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${url}/#app`,
    url,
    name,
    description,
    inLanguage: locale,
    applicationCategory: 'UtilityApplication',
    operatingSystem: 'Web',
    isPartOf: { '@id': WEBSITE_ID },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

export function buildJsonLd(...nodes: Record<string, unknown>[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': nodes,
  };
}
