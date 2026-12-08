import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { InStockToggle } from '~/components/recalc/inStockToggle';
import { StockBadge } from '~/components/recalc/stockBadge';
import { VendorBadge } from '~/components/recalc/vendorBadge';
import { Skeleton } from '~/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { useStockStatus } from '~/hooks/useStockStatus';
import { useT } from '~/i18n/react';
import { Belt } from '~/lib/models/Belt';
import { withVariant } from '~/lib/productUrl';
import { isUnavailable, stockKey } from '~/lib/stock';
import { type JSONBelt, zJSONBeltSchema } from '~/lib/types/belts';
import type { Vendor } from '~/lib/types/common';

const SKELETON_ROW_COUNT = 4;

export function BeltTable({
  filterFn = () => true,
}: {
  filterFn?: (belt: Belt) => boolean;
}) {
  const [allBelts, setAllBelts] = useState<JSONBelt[] | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const t = useT();

  useEffect(() => {
    async function loadBelts() {
      const [
        wcpBelts,
        swyftBelts,
        vbgBelts,
        revBelts,
        andyMarkBelts,
        lastAnvilBelts,
        sdsBelts,
        thriftyBelts,
      ] = await Promise.all([
        import('~/genData/WCP/belts.json').then((m) => m.default),
        import('~/genData/Swyft/belts.json').then((m) => m.default),
        import('~/genData/VBeltGuys/belts.json').then((m) => m.default),
        import('~/genData/REV/belts.json').then((m) => m.default),
        import('~/genData/AndyMark/belts.json').then((m) => m.default),
        import('~/genData/LastAnvil/belts.json').then((m) => m.default),
        import('~/genData/SDS/belts.json').then((m) => m.default),
        import('~/genData/Thrifty/belts.json').then((m) => m.default),
      ]);
      setAllBelts(
        zJSONBeltSchema
          .array()
          .parse([
            ...wcpBelts,
            ...swyftBelts,
            ...vbgBelts,
            ...revBelts,
            ...andyMarkBelts,
            ...lastAnvilBelts,
            ...sdsBelts,
            ...thriftyBelts,
          ]),
      );
    }
    void loadBelts();
  }, []);

  const belts = useMemo(() => {
    if (!allBelts) return [];
    return allBelts
      .map((b) => Belt.fromJson(b))
      .filter(filterFn)
      .sort(
        (a, b) =>
          a.teeth - b.teeth ||
          a.vendor.localeCompare(b.vendor) ||
          a.width.baseScalar - b.width.baseScalar,
      );
  }, [allBelts, filterFn]);
  const stock = useStockStatus(belts);
  const shownBelts = inStockOnly
    ? belts.filter((b) => !isUnavailable(stock.get(stockKey(b))))
    : belts;

  return (
    <div className="overflow-hidden rounded-md border shadow-sm">
      <Table className="min-w-lg table-fixed">
        <colgroup>
          <col />
          <col className="w-20" />
          <col className="w-20" />
          <col className="w-28" />
        </colgroup>

        <TableHeader>
          <TableRow>
            <TableHead
              colSpan={4}
              className="bg-primary/8 font-semibold text-foreground"
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <span className="col-start-2">
                  {t('Matching COTS Belts')}
                  {allBelts !== null && (
                    <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {shownBelts.length}
                    </span>
                  )}
                </span>
                <InStockToggle
                  checked={inStockOnly}
                  onCheckedChange={setInStockOnly}
                />
              </div>
            </TableHead>
          </TableRow>
          <TableRow>
            <TableHead className="bg-primary/4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t('SKU')}
            </TableHead>
            <TableHead className="bg-primary/4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t('Teeth')}
            </TableHead>
            <TableHead className="bg-primary/4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t('Width')}
            </TableHead>
            <TableHead className="bg-primary/4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t('Stock')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allBelts === null ? (
            Array.from({ length: SKELETON_ROW_COUNT }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-5 w-12 rounded" />
                    <Skeleton className="h-4 w-28" />
                  </div>
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-8" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-10" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </TableCell>
              </TableRow>
            ))
          ) : shownBelts.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={4}
                className="py-6 text-center text-sm text-muted-foreground"
              >
                {t('No matching belts found')}
              </TableCell>
            </TableRow>
          ) : (
            shownBelts.map((belt, index) => {
              const prevBelt = index > 0 ? shownBelts[index - 1] : null;
              const isNewGroup =
                prevBelt !== null && prevBelt.teeth !== belt.teeth;

              const defaultSku = `${belt.vendor}-${belt.teeth}T-${belt.width.format().replace(' ', '')}`;
              // Vendor data can have an empty-string sku, which should fall
              // back to defaultSku the same as a missing (null) one.
              // oxlint-disable-next-line typescript/prefer-nullish-coalescing
              const sku = belt.sku || defaultSku;
              const url = withVariant(belt.url, belt.variantId);

              return (
                <Fragment key={sku}>
                  {isNewGroup && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={4}
                        className="bg-muted/40 py-1 pl-3 text-xs font-semibold text-muted-foreground"
                      >
                        {belt.teeth}T
                      </TableCell>
                    </TableRow>
                  )}
                  <TableRow className="hover:bg-muted/40">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <VendorBadge vendor={belt.vendor as Vendor} url={url} />
                        <Link
                          to={url}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {sku}
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">{belt.teeth}</TableCell>
                    <TableCell className="tabular-nums">
                      {belt.width.format()}
                    </TableCell>
                    <TableCell>
                      <StockBadge status={stock.get(stockKey(belt))} />
                    </TableCell>
                  </TableRow>
                </Fragment>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
