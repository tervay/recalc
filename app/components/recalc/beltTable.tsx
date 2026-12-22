import { ProductTable, useProducts } from '~/components/recalc/productTable';
import { loadBelts } from '~/lib/catalog';
import { Belt } from '~/lib/models/Belt';

function beltSku(belt: Belt) {
  return belt.sku?.length
    ? belt.sku
    : `${belt.vendor}-${belt.teeth}T-${belt.width.format().replace(' ', '')}`;
}

export function BeltTable({
  filterFn = () => true,
}: {
  filterFn?: (product: Belt) => boolean;
}) {
  const products = useProducts(loadBelts, Belt);
  return (
    <ProductTable
      title="Belts"
      products={products}
      filterFn={filterFn}
      compare={(a, b) =>
        a.teeth - b.teeth ||
        a.vendor.localeCompare(b.vendor) ||
        a.width.baseScalar - b.width.baseScalar
      }
      columns={[
        {
          label: 'Teeth',
          width: 'w-20',
          skeleton: 'h-4 w-8',
          render: (b) => b.teeth,
          numeric: true,
        },
        {
          label: 'Width',
          width: 'w-20',
          skeleton: 'h-4 w-10',
          render: (b) => b.width.format(),
          numeric: true,
        },
      ]}
      groupBy={(b) => ({ key: b.teeth, label: `${b.teeth}T` })}
      productName={(b) => beltSku(b)}
      productKey={(b) => beltSku(b)}
      className="min-w-lg"
    />
  );
}
