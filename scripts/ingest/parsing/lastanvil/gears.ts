import { urlForHandle } from 'scripts/ingest/vendors';

import type { JSONGear } from '~/lib/types/gears';
import { zJSONGearSchema } from '~/lib/types/gears';
import type { ShopifyProduct } from '~/lib/types/shopify';

const VARIANT_RE = /^(?<teeth>\d+)T$/;

export function parseLastAnvilGears(products: ShopifyProduct[]): JSONGear[] {
  const gears: JSONGear[] = [];

  for (const product of products) {
    if (product.title !== 'Gears') continue;

    for (const variant of product.variants) {
      const variantMatch = VARIANT_RE.exec(variant.title);
      if (!variantMatch?.groups) continue;

      try {
        gears.push(
          zJSONGearSchema.parse({
            teeth: Number(variantMatch.groups.teeth),
            dp: 20,
            bore: '1/2" Hex',
            url: urlForHandle(product.handle, 'LastAnvil', variant.id),
            sku: variant.sku,
            variantId: variant.id,
            vendor: 'LastAnvil',
          }),
        );
      } catch (error) {
        console.error(`Error parsing LastAnvil gear: ${variant.title}`, error);
      }
    }
  }

  return gears;
}
