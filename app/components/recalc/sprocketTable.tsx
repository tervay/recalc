import { BoreBadge } from '~/components/recalc/boreBadge';
import { ProductTable, useProducts } from '~/components/recalc/productTable';
import { loadSprockets } from '~/lib/catalog';
import Sprocket from '~/lib/models/Sprocket';

export function SprocketTable({
  filterFn = () => true,
}: {
  filterFn?: (product: Sprocket) => boolean;
}) {
  const products = useProducts(loadSprockets, Sprocket);
  return (
    <ProductTable
      title="Sprockets"
      products={products}
      filterFn={filterFn}
      compare={(a, b) =>
        a.teeth - b.teeth ||
        a.bore.localeCompare(b.bore) ||
        a.vendor.localeCompare(b.vendor) ||
        (a.sku ?? '').localeCompare(b.sku ?? '')
      }
      columns={[
        {
          label: 'Teeth',
          width: 'w-20',
          skeleton: 'h-4 w-8',
          render: (s) => s.teeth,
        },
        {
          label: 'Bore',
          width: 'w-28',
          skeleton: 'h-4 w-10',
          render: (s) => <BoreBadge bore={s.bore} />,
        },
      ]}
      groupBy={(s) => ({ key: s.teeth, label: `${s.teeth}T` })}
      productName={(s) => s.sku}
      productKey={(s) => s.sku}
      compact
    />
  );
}
