import { Product, brandLabel } from '../models/product';
import { ProductQuery } from '../models/query';

/**
 * Applies the query's filters in a single pass. The search terms and brand set are built once
 * before the loop, not once per product.
 *
 * To feed the brand summary table, call this with `{ ...query, brands: [] }` so choosing a
 * brand does not shrink the summary down to just that brand.
 */
export const filterProducts = (products: readonly Product[], query: ProductQuery): Product[] => {
  const terms = query.search.toLowerCase().split(/\s+/).filter(Boolean);
  const brands = new Set(query.brands);

  return products.filter(
    (product) =>
      (query.category === 'all' || product.category === query.category) &&
      terms.every((term) => product.searchText.includes(term)) &&
      (brands.size === 0 || brands.has(brandLabel(product))) &&
      (query.minRating === 0 || (product.rating !== null && product.rating >= query.minRating)) &&
      (query.temperature === 'any' || product.temperature === query.temperature) &&
      (!query.hasNutrition || product.hasNutrition),
  );
};
