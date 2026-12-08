import { Badge } from '~/components/ui/badge';
import { Skeleton } from '~/components/ui/skeleton';
import type { MessageKey } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import type { StockStatus } from '~/lib/stock';

const LABELS: Record<Exclude<StockStatus, 'unknown'>, MessageKey> = {
  'in-stock': 'In stock',
  backorder: 'Backorder',
  'out-of-stock': 'Out of stock',
};

const VARIANTS = {
  'in-stock': 'secondary',
  backorder: 'destructive',
  'out-of-stock': 'destructive',
} as const satisfies Record<Exclude<StockStatus, 'unknown'>, string>;

export function StockBadge({ status }: { status: StockStatus | undefined }) {
  const t = useT();

  if (status === undefined) {
    return (
      <Skeleton data-testid="stock-loading" className="h-5 w-16 rounded-full" />
    );
  }
  if (status === 'unknown') {
    return (
      <span aria-label={t('Stock unknown')} className="text-muted-foreground">
        -
      </span>
    );
  }
  return <Badge variant={VARIANTS[status]}>{t(LABELS[status])}</Badge>;
}
