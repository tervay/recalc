import { cn } from 'cn';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { withVariant } from '~/lib/productUrl';
import { isUnavailable, stockKey, type StockItem } from '~/lib/stock';
import { zVendorSchema } from '~/lib/types/common';

export function useProducts<J, P>(
  load: () => Promise<J[]>,
  model: { fromJson: (json: J) => P },
) {
  const [products, setProducts] = useState<P[] | null>(null);
  useEffect(() => {
    void load().then((rows) =>
      setProducts(rows.map((row) => model.fromJson(row))),
    );
  }, [load, model]);
  return products;
}

type Column<P> = {
  label: string;
  width: string;
  skeleton: string;
  render: (product: P) => ReactNode;
  numeric?: boolean;
};

type Product = StockItem & { url: string };

export function ProductTable<P extends Product>({
  title,
  products,
  filterFn,
  compare,
  columns,
  groupBy,
  productName,
  productKey,
  wheelNames = false,
  compact = false,
  className,
}: {
  title: string;
  products: P[] | null;
  filterFn: (product: P) => boolean;
  compare: (a: P, b: P) => number;
  columns: Column<P>[];
  groupBy: (product: P) => { key: number; label: string };
  productName: (product: P) => ReactNode;
  productKey: (product: P) => string | null;
  wheelNames?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const [inStockOnly, setInStockOnly] = useState(false);
  const matching = useMemo(
    () => (products ?? []).filter(filterFn).sort(compare),
    [products, filterFn, compare],
  );
  const stock = useStockStatus(matching);
  const shown = inStockOnly
    ? matching.filter((p) => !isUnavailable(stock.get(stockKey(p))))
    : matching;
  const colSpan = columns.length + 2;
  const headerClass = compact
    ? 'bg-primary/4'
    : 'bg-primary/4 text-xs font-medium tracking-wide text-muted-foreground uppercase';

  return (
    <div
      className={
        compact
          ? 'rounded-md border'
          : 'overflow-hidden rounded-md border shadow-sm'
      }
    >
      <Table className={cn('min-w-xl table-fixed', className)}>
        <colgroup>
          <col />
          {columns.map((column) => (
            <col key={column.label} className={column.width} />
          ))}
          <col className="w-28" />
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead
              colSpan={colSpan}
              className={
                compact
                  ? 'bg-primary/8 font-bold'
                  : 'bg-primary/8 font-semibold text-foreground'
              }
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <span className="col-start-2">
                  Matching COTS {title}
                  {!compact && products !== null && (
                    <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {shown.length}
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
            <TableHead className={headerClass}>
              {wheelNames ? 'Wheel' : 'SKU'}
            </TableHead>
            {columns.map((column) => (
              <TableHead key={column.label} className={headerClass}>
                {column.label}
              </TableHead>
            ))}
            <TableHead className={headerClass}>Stock</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!compact && products === null ? (
            Array.from({ length: 4 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-5 w-12 rounded" />
                    {wheelNames ? (
                      <div className="flex flex-col gap-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    ) : (
                      <Skeleton className="h-4 w-28" />
                    )}
                  </div>
                </TableCell>
                {columns.map((column) => (
                  <TableCell key={column.label}>
                    <Skeleton className={column.skeleton} />
                  </TableCell>
                ))}
                <TableCell>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </TableCell>
              </TableRow>
            ))
          ) : !compact && shown.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={colSpan}
                className="py-6 text-center text-sm text-muted-foreground"
              >
                No matching {title.toLowerCase()} found
              </TableCell>
            </TableRow>
          ) : (
            shown.map((product, index) => {
              const group = groupBy(product);
              const newGroup =
                index > 0 && groupBy(shown[index - 1]).key !== group.key;
              const url = withVariant(product.url, product.variantId);
              return (
                <Fragment key={productKey(product)}>
                  {newGroup &&
                    (compact ? (
                      <TableRow>
                        <TableCell colSpan={colSpan} className="h-px p-0">
                          <div className="h-px bg-border" />
                        </TableCell>
                      </TableRow>
                    ) : (
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={colSpan}
                          className="bg-muted/40 py-1 pl-3 text-xs font-semibold text-muted-foreground"
                        >
                          {group.label}
                        </TableCell>
                      </TableRow>
                    ))}
                  <TableRow
                    className={compact ? undefined : 'hover:bg-muted/40'}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <VendorBadge
                          vendor={zVendorSchema.parse(product.vendor)}
                          url={url}
                        />
                        {wheelNames ? (
                          <div className="flex flex-col">
                            <Link
                              to={url}
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {productName(product)}
                            </Link>
                            {product.sku !== null && (
                              <span className="font-mono text-xs text-muted-foreground">
                                {product.sku}
                              </span>
                            )}
                          </div>
                        ) : (
                          <Link
                            to={url}
                            className={cn(
                              'min-w-0 wrap-anywhere whitespace-normal',
                              !compact &&
                                'text-primary underline-offset-4 hover:underline',
                            )}
                          >
                            {productName(product)}
                          </Link>
                        )}
                      </div>
                    </TableCell>
                    {columns.map((column) => (
                      <TableCell
                        key={column.label}
                        className={column.numeric ? 'tabular-nums' : undefined}
                      >
                        {column.render(product)}
                      </TableCell>
                    ))}
                    <TableCell>
                      <StockBadge status={stock.get(stockKey(product))} />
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
