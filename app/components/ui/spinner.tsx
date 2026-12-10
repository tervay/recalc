import { cn } from 'cn';
import Loader2Icon from '~icons/lucide/loader-2';

import { useT } from '~/i18n/react';

function Spinner({ className, ...props }: React.ComponentProps<'svg'>) {
  const t = useT();

  return (
    <Loader2Icon
      role="status"
      aria-label={t('Loading')}
      className={cn('size-4 animate-spin', className)}
      {...props}
    />
  );
}

export { Spinner };
