import { BoreBadge } from '~/components/recalc/boreBadge';
import { ProductTable, useProducts } from '~/components/recalc/productTable';
import { loadPulleys } from '~/lib/catalog';
import Pulley from '~/lib/models/Pulley';

export function PulleyTable({
  filterFn = () => true,
}: {
  filterFn?: (product: Pulley) => boolean;
}) {
  const products = useProducts(loadPulleys, Pulley);
  return (
    <ProductTable
      title="Pulleys"
      products={products}
      filterFn={filterFn}
      compare={(a, b) =>
        a.teeth - b.teeth ||
        a.vendor.localeCompare(b.vendor) ||
        a.bore.localeCompare(b.bore) ||
        a.width.baseScalar - b.width.baseScalar
      }
      columns={[
        {
          label: 'Teeth',
          width: 'w-20',
          skeleton: 'h-4 w-8',
          render: (p) => p.teeth,
          numeric: true,
        },
        {
          label: 'Width',
          width: 'w-20',
          skeleton: 'h-4 w-10',
          render: (p) => p.width.format(),
          numeric: true,
        },
        {
          label: 'Bore',
          width: 'w-28',
          skeleton: 'h-5 w-16 rounded-full',
          render: (p) => <BoreBadge bore={p.bore} />,
        },
      ]}
      groupBy={(p) => ({ key: p.teeth, label: `${p.teeth}T` })}
      productName={(p) => p.sku}
      productKey={(p) => p.sku}
    />
  );
}
