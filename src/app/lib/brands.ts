import { Product, brandLabel } from '../models/product';
import { BrandSortKey } from '../models/query';
import { SortValue } from './sort';

export interface BrandSummaryRow {
  brand: string;
  count: number;
  /** Averaged over rated products only. Null if none of the brand's products are rated. */
  averageRating: number | null;
}

interface Totals {
  count: number;
  ratingSum: number;
  ratedCount: number;
}

/** One row per brand, most products first, then alphabetical. */
export const summarizeBrands = (products: readonly Product[]): BrandSummaryRow[] => {
  const totalsByBrand = products.reduce((totals, product) => {
    const label = brandLabel(product);
    const entry = totals.get(label) ?? { count: 0, ratingSum: 0, ratedCount: 0 };
    entry.count += 1;
    if (product.rating !== null) {
      entry.ratingSum += product.rating;
      entry.ratedCount += 1;
    }
    return totals.set(label, entry);
  }, new Map<string, Totals>());

  return [...totalsByBrand]
    .map(([brand, { count, ratingSum, ratedCount }]) => ({
      brand,
      count,
      averageRating: ratedCount > 0 ? ratingSum / ratedCount : null,
    }))
    .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
};

export const brandSortValue = (row: BrandSummaryRow, key: BrandSortKey): SortValue => {
  switch (key) {
    case 'brand':
      return row.brand;
    case 'count':
      return row.count;
    case 'averageRating':
      return row.averageRating;
  }
};
