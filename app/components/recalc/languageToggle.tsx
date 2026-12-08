import { cn } from 'cn';
import { useLocation, useNavigate } from 'react-router';
import Languages from '~icons/lucide/languages';

import { Button } from '~/components/ui/button';
import { DEFAULT_LOCALE, otherLocale } from '~/i18n/locale';
import { useLocale, useT } from '~/i18n/react';
import { setLocalePreference } from '~/i18n/store';

/**
 * Switches the UI between Simplified Chinese and English.
 *
 * The choice is persisted in a cookie, applied to the client locale store, and
 * reflected in the URL's `lng` parameter so the current address stays
 * shareable and a reload cannot resurrect an older language override.
 */
export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const nextLocale = otherLocale(locale);

  const switchLocale = () => {
    setLocalePreference(nextLocale);

    const search = new URLSearchParams(location.search);
    if (nextLocale === DEFAULT_LOCALE) {
      search.delete('lng');
    } else {
      search.set('lng', nextLocale);
    }
    const query = search.toString();
    void navigate(
      {
        pathname: location.pathname,
        search: query === '' ? '' : `?${query}`,
        hash: location.hash,
      },
      { replace: true },
    );
  };

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn('relative', className)}
      aria-label={
        nextLocale === 'en' ? t('Switch to English') : t('Switch to Chinese')
      }
      onClick={switchLocale}
    >
      <Languages className="size-5" />
    </Button>
  );
}
