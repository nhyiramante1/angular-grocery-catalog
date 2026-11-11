import { ProductQuery, createDefaultQuery } from '../models/query';

/**
 * Applies a change to the query. Any change sends the user back to page 1, since the old page
 * number may not exist under the new filters or sort. Only an explicit `page` in the patch
 * (the paginator) keeps its own value.
 */
export const applyQueryPatch = (
  query: ProductQuery,
  patch: Partial<ProductQuery>,
): ProductQuery => ({
  ...query,
  ...patch,
  page: patch.page ?? 1,
});

/** True if anything besides sorting and paging is set, so "Clear filters" has something to do. */
export const hasActiveFilters = (query: ProductQuery): boolean =>
  query.category !== 'all' ||
  query.search !== '' ||
  query.brands.length > 0 ||
  query.minRating > 0 ||
  query.temperature !== 'any' ||
  query.hasNutrition;

/** Resets every filter but keeps how the user chose to sort and how many rows per page. */
export const clearFilters = (query: ProductQuery): ProductQuery => ({
  ...createDefaultQuery(),
  sort: query.sort,
  brandSort: query.brandSort,
  pageSize: query.pageSize,
});
