import { parseLastAnvilGears } from 'scripts/ingest/parsing/lastanvil/gears';
import { describe, expect, it } from 'vitest';

import type { ShopifyProduct, ShopifyVariant } from '~/lib/types/shopify';

function makeVariant(
  overrides: Partial<ShopifyVariant> & { id: number; product_id: number },
): ShopifyVariant {
  return {
    title: 'Default Title',
    option1: null,
    option2: null,
    option3: null,
    sku: null,
    available: true,
    price: '10.00',
    grams: 0,
    position: 1,
    ...overrides,
  } as ShopifyVariant;
}

function makeProduct(
  overrides: Partial<ShopifyProduct> & { id: number },
): ShopifyProduct {
  return {
    title: 'Test Product',
    handle: 'test-product',
    vendor: 'LastAnvil',
    product_type: '',
    tags: [],
    images: [],
    options: [],
    variants: [],
    ...overrides,
  } as unknown as ShopifyProduct;
}

function gearProduct(...variantTitles: string[]): ShopifyProduct {
  return makeProduct({
    id: 1,
    title: 'Gears',
    handle: 'gears',
    product_type: 'Gear',
    variants: variantTitles.map((title, i) =>
      makeVariant({ id: 10 + i, product_id: 1, title, sku: `26017${i}` }),
    ),
  });
}

describe('parseLastAnvilGears', () => {
  it('parses a 20DP 1/2" hex gear variant', () => {
    expect(parseLastAnvilGears([gearProduct('30T')])).toEqual([
      {
        teeth: 30,
        dp: 20,
        bore: '1/2" Hex',
        url: 'https://www.lastanvil.com/products/gears?variant=10',
        sku: '260170',
        variantId: 10,
        vendor: 'LastAnvil',
      },
    ]);
  });

  it('parses every tooth count variant', () => {
    const teeth = parseLastAnvilGears([gearProduct('30T', '34T', '40T')]).map(
      (g) => g.teeth,
    );
    expect(teeth).toEqual([30, 34, 40]);
  });

  it('skips variants without a tooth count', () => {
    expect(parseLastAnvilGears([gearProduct('Default Title')])).toEqual([]);
  });

  it('skips products that are not the gears product', () => {
    const product = makeProduct({
      id: 2,
      title: 'Pulleys',
      handle: 'pulleys',
      variants: [makeVariant({ id: 20, product_id: 2, title: '30T' })],
    });
    expect(parseLastAnvilGears([product])).toEqual([]);
  });
});
