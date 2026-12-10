import { cn } from 'cn';
import AlertTriangleIcon from '~icons/lucide/triangle-alert';

import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { useT } from '~/i18n/react';

function Warning() {
  const t = useT();

  return (
    <Alert
      className={cn(
        `mx-auto w-full border-yellow-200 bg-yellow-50 text-yellow-900 md:w-1/3 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-100`,
      )}
    >
      <AlertTriangleIcon />
      <AlertTitle className="text-yellow-900 dark:text-yellow-100">
        {t('Warning')}
      </AlertTitle>
      <AlertDescription className="text-yellow-800 *:contents dark:text-yellow-200">
        {t('These calculators are provided as reference')}&nbsp;
        <b>{t('only')}</b>
        {t(
          '. These should not be taken as the holy truth of the universe - they are estimates created in order to guide you to the best solution. I cannot guarantee the math is perfectly accurate in all scenarios.',
        )}
      </AlertDescription>
    </Alert>
  );
}

export { Warning };
