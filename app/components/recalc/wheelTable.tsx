import { useMemo, useState } from 'react';

import { BoreBadge } from '~/components/recalc/boreBadge';
import { ProductTable, useProducts } from '~/components/recalc/productTable';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { loadWheels } from '~/lib/catalog';
import Wheel from '~/lib/models/Wheel';
import {
  compareWheelBores,
  zWheelBoreSchema,
  type WheelBore,
} from '~/lib/types/wheels';

const diameterLabel = (wheel: Wheel) =>
  `${wheel.diameter.to('in').scalar.toFixed(2)}"`;

export function WheelTable({
  filterFn = () => true,
}: {
  filterFn?: (wheel: Wheel) => boolean;
}) {
  const allWheels = useProducts(loadWheels, Wheel);
  const [selectedBores, setSelectedBores] = useState<WheelBore[]>([]);
  const availableBores = useMemo(
    () =>
      [...new Set((allWheels ?? []).map((w) => w.bore))].sort(
        compareWheelBores,
      ),
    [allWheels],
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Bore
        </span>
        <ToggleGroup
          multiple
          size="sm"
          variant="outline"
          className="w-auto min-w-0 flex-1 flex-wrap"
          value={selectedBores}
          onValueChange={(value) =>
            setSelectedBores(zWheelBoreSchema.array().parse(value))
          }
          aria-label="Filter wheels by bore"
        >
          {availableBores.map((bore) => (
            <ToggleGroupItem
              key={bore}
              value={bore}
              aria-label={bore}
              className="cursor-pointer aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
            >
              {bore}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <ProductTable
        title="Wheels"
        products={allWheels}
        filterFn={(w) =>
          filterFn(w) &&
          (selectedBores.length === 0 || selectedBores.includes(w.bore))
        }
        compare={(a, b) =>
          a.diameter.baseScalar - b.diameter.baseScalar ||
          a.vendor.localeCompare(b.vendor) ||
          a.name.localeCompare(b.name) ||
          compareWheelBores(a.bore, b.bore) ||
          (a.durometer ?? '').localeCompare(b.durometer ?? '')
        }
        columns={[
          {
            label: 'Diameter',
            width: 'w-24',
            skeleton: 'h-4 w-12',
            render: diameterLabel,
            numeric: true,
          },
          {
            label: 'Bore',
            width: 'w-28',
            skeleton: 'h-4 w-10',
            render: (w) => <BoreBadge bore={w.bore} />,
          },
          {
            label: 'Type',
            width: 'w-24',
            skeleton: 'h-4 w-14',
            render: (w) => w.type,
          },
          {
            label: 'Durometer',
            width: 'w-28',
            skeleton: 'h-4 w-10',
            render: (w) => w.durometer ?? '\u2014',
            numeric: true,
          },
        ]}
        groupBy={(w) => ({
          key: w.diameter.baseScalar,
          label: diameterLabel(w),
        })}
        productName={(w) => w.name}
        productKey={(w) =>
          w.sku ??
          `${w.vendor}-${w.name}-${w.diameter.baseScalar}-${w.bore}-${w.durometer}`
        }
        wheelNames
        className="min-w-4xl"
      />
    </div>
  );
}
