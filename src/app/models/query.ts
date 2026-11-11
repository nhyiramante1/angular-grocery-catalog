import { Category, FavoriteRef, Temperature } from './product';

export type SortDirection = 'asc' | 'desc';

/** One active sort. "No sort" is represented by null, not by a special key. */
export interface SortState<K extends string = string> {
  key: K;
  direction: SortDirection;
}

export const PRODUCT_SORT_KEYS = [
  'description',
  'brand',
  'category',
  'size',
  'rating',
  'reviewCount',
  'calories',
] as const;

export type ProductSortKey = (typeof PRODUCT_SORT_KEYS)[number];

export const BRAND_SORT_KEYS = ['brand', 'count', 'averageRating'] as const;

export type BrandSortKey = (typeof BRAND_SORT_KEYS)[number];

export const PAGE_SIZES = [10, 25, 50, 100] as const;

export const DEFAULT_PAGE_SIZE = 25;

/** Everything about the products view that lives in the URL query string. */
export interface ProductQuery {
  category: Category | 'all';
  search: string;
  /** Selected brand names (exact match). Uses NO_BRAND for products without a brand. */
  brands: string[];
  /** 0 means "any rating". */
  minRating: number;
  temperature: Temperature | 'any';
  hasNutrition: boolean;
  sort: SortState<ProductSortKey> | null;
  brandSort: SortState<BrandSortKey> | null;
  page: number;
  pageSize: number;
}

/** A function, not a constant, so no two callers ever share the same `brands` array. */
export const createDefaultQuery = (): ProductQuery => ({
  category: 'all',
  search: '',
  brands: [],
  minRating: 0,
  temperature: 'any',
  hasNutrition: false,
  sort: null,
  brandSort: null,
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
});

/** Everything about the favorites view that lives in the query string. */
export interface FavoritesQuery {
  /**
   * The list from a shared link (`?fav=`), or null when the page shows the visitor's own list.
   * An empty array means a shared link was opened but nothing in it was usable.
   */
  shared: FavoriteRef[] | null;
  sort: SortState<ProductSortKey> | null;
  page: number;
  pageSize: number;
}
