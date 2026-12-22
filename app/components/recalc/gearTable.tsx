import { BoreBadge } from '~/components/recalc/boreBadge';
import { ProductTable, useProducts } from '~/components/recalc/productTable';
import { loadGears } from '~/lib/catalog';
import Gear from '~/lib/models/Gear';

export function GearTable({
  filterFn = () => true,
}: {
  filterFn?: (product: Gear) => boolean;
}) {
  const products = useProducts(loadGears, Gear);
  return (
    <ProductTable
      title="Gears"
      products={products}
      filterFn={filterFn}
      compare={(a, b) =>
        a.teeth - b.teeth ||
        a.dp - b.dp ||
        a.bore.localeCompare(b.bore) ||
        a.vendor.localeCompare(b.vendor)
      }
      columns={[
        {
          label: 'Teeth',
          width: 'w-20',
          skeleton: 'h-4 w-8',
          render: (g) => g.teeth,
          numeric: true,
        },
        {
          label: 'Bore',
          width: 'w-28',
          skeleton: 'h-4 w-10',
          render: (g) => <BoreBadge bore={g.bore} />,
        },
      ]}
      groupBy={(g) => ({ key: g.teeth, label: `${g.teeth}T` })}
      productName={(g) => (g.sku?.length ? g.sku : 'N/A')}
      productKey={(g) =>
        g.sku?.length ? g.sku : `${g.vendor}-${g.teeth}-${g.dp}-${g.bore}`
      }
    />
  );
}
