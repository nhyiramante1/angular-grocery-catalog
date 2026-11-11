import { NO_BRAND } from '../models/product';
import { makeProduct } from '../testing/fixtures';
import { brandSortValue, summarizeBrands } from './brands';

describe('summarizeBrands', () => {
  it('counts products per brand', () => {
    const products = [
      makeProduct({ brand: 'Acme' }),
      makeProduct({ brand: 'Acme' }),
      makeProduct({ brand: 'Globex' }),
    ];

    const rows = summarizeBrands(products);

    expect(rows.map(({ brand, count }) => [brand, count])).toEqual([
      ['Acme', 2],
      ['Globex', 1],
    ]);
  });

  it('averages ratings over rated products only', () => {
    const products = [
      makeProduct({ brand: 'Acme', rating: 5 }),
      makeProduct({ brand: 'Acme', rating: 3 }),
      makeProduct({ brand: 'Acme', rating: null }),
    ];

    const [row] = summarizeBrands(products);

    expect(row?.count).toBe(3);
    expect(row?.averageRating).toBe(4);
  });

  it('gives a null average when no product is rated', () => {
    const [row] = summarizeBrands([makeProduct({ brand: 'Acme', rating: null })]);

    expect(row?.averageRating).toBeNull();
  });

  it('groups products without a brand under one label', () => {
    const products = [makeProduct({ brand: null }), makeProduct({ brand: null })];

    expect(summarizeBrands(products)).toEqual([{ brand: NO_BRAND, count: 2, averageRating: 4 }]);
  });

  it('lists the biggest brands first, then alphabetical', () => {
    const products = [
      makeProduct({ brand: 'Zed' }),
      makeProduct({ brand: 'Acme' }),
      makeProduct({ brand: 'Big' }),
      makeProduct({ brand: 'Big' }),
    ];

    expect(summarizeBrands(products).map((row) => row.brand)).toEqual(['Big', 'Acme', 'Zed']);
  });

  it('returns no rows for no products', () => {
    expect(summarizeBrands([])).toEqual([]);
  });
});

describe('brandSortValue', () => {
  it('reads the field each key names', () => {
    const row = { brand: 'Acme', count: 7, averageRating: 4.5 };

    expect(brandSortValue(row, 'brand')).toBe('Acme');
    expect(brandSortValue(row, 'count')).toBe(7);
    expect(brandSortValue(row, 'averageRating')).toBe(4.5);
  });
});
