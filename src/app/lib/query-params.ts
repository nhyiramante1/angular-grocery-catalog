import { Temperature, isCategory, isTemperature } from '../models/product';
import { parseFav, serializeFav } from './favorites';
import {
  BRAND_SORT_KEYS,
  BrandSortKey,
  DEFAULT_PAGE_SIZE,
  FavoritesQuery,
  PAGE_SIZES,
  PRODUCT_SORT_KEYS,
  ProductQuery,
  ProductSortKey,
  SortState,
  createDefaultQuery,
} from '../models/query';

/**
 * The part of Angular's ParamMap (and the browser's URLSearchParams) this file needs. Keeping it
 * this small means these functions have no dependency on the framework.
 */
export interface ParamReader {
  get(name: string): string | null;
  getAll(name: string): string[];
}

const MAX_TEXT_LENGTH = 100;
const MAX_BRANDS = 25;
const MAX_PAGE = 100_000;

const cleanText = (value: string | null): string => (value ?? '').trim().slice(0, MAX_TEXT_LENGTH);

/** Accepts only plain digits, so "-5", "1e9", "1.5" and " 3" all fall back to the default. */
const parseWholeNumber = (value: string | null, fallback: number, max: number): number =>
  value !== null && /^\d{1,9}$/.test(value) ? Math.min(max, Number(value)) : fallback;

/** Accepts "0" to "5" with up to two decimals. Anything else means "any rating". */
const parseRating = (value: string | null): number =>
  value !== null && /^[0-5](\.\d{1,2})?$/.test(value) ? Math.min(5, Number(value)) : 0;

/** Only keys on the allow-list count, so the URL can never name an arbitrary property. */
const parseSort = <K extends string>(
  keyParam: string | null,
  directionParam: string | null,
  allowed: readonly K[],
): SortState<K> | null => {
  const key = allowed.find((candidate) => candidate === keyParam);
  return key === undefined ? null : { key, direction: directionParam === 'desc' ? 'desc' : 'asc' };
};

const parseTemperature = (value: string | null): Temperature | 'any' =>
  isTemperature(value) ? value : 'any';

/**
 * Reads the products view from the URL. It never throws: every value that is missing, malformed
 * or hostile falls back to its default, because the URL is untrusted input.
 */
export const parseQuery = (params: ParamReader): ProductQuery => {
  const defaults = createDefaultQuery();
  const category = params.get('cat');
  const pageSize = parseWholeNumber(params.get('size'), DEFAULT_PAGE_SIZE, Number.MAX_SAFE_INTEGER);

  return {
    category: isCategory(category) ? category : defaults.category,
    search: cleanText(params.get('q')),
    brands: [...new Set(params.getAll('brand').map(cleanText).filter(Boolean))].slice(
      0,
      MAX_BRANDS,
    ),
    minRating: parseRating(params.get('minRating')),
    temperature: parseTemperature(params.get('temp')),
    hasNutrition: params.get('nutrition') === '1',
    sort: parseSort<ProductSortKey>(params.get('sort'), params.get('dir'), PRODUCT_SORT_KEYS),
    brandSort: parseSort<BrandSortKey>(params.get('bsort'), params.get('bdir'), BRAND_SORT_KEYS),
    page: Math.max(1, parseWholeNumber(params.get('page'), 1, MAX_PAGE)),
    pageSize: PAGE_SIZES.find((allowed) => allowed === pageSize) ?? DEFAULT_PAGE_SIZE,
  };
};

/**
 * The query as URL parameters. Values that match the defaults are left out so shared links stay
 * short. Parsing the result gives back the same query.
 */
export const serializeQuery = (query: ProductQuery): Record<string, string | string[]> => {
  const params: Record<string, string | string[]> = {};

  if (query.category !== 'all') params['cat'] = query.category;
  if (query.search !== '') params['q'] = query.search;
  if (query.brands.length > 0) params['brand'] = [...query.brands];
  if (query.minRating > 0) params['minRating'] = String(query.minRating);
  if (query.temperature !== 'any') params['temp'] = query.temperature;
  if (query.hasNutrition) params['nutrition'] = '1';
  if (query.sort !== null) {
    params['sort'] = query.sort.key;
    params['dir'] = query.sort.direction;
  }
  if (query.brandSort !== null) {
    params['bsort'] = query.brandSort.key;
    params['bdir'] = query.brandSort.direction;
  }
  if (query.page > 1) params['page'] = String(query.page);
  if (query.pageSize !== DEFAULT_PAGE_SIZE) params['size'] = String(query.pageSize);

  return params;
};

/**
 * Reads the favorites view from the URL. Like parseQuery it never throws; `fav` is checked by
 * parseFav, which drops anything that is not a known category and a numeric id.
 */
export const parseFavoritesQuery = (params: ParamReader): FavoritesQuery => {
  const pageSize = parseWholeNumber(params.get('size'), DEFAULT_PAGE_SIZE, Number.MAX_SAFE_INTEGER);

  return {
    shared: parseFav(params.get('fav')),
    sort: parseSort<ProductSortKey>(params.get('sort'), params.get('dir'), PRODUCT_SORT_KEYS),
    page: Math.max(1, parseWholeNumber(params.get('page'), 1, MAX_PAGE)),
    pageSize: PAGE_SIZES.find((allowed) => allowed === pageSize) ?? DEFAULT_PAGE_SIZE,
  };
};

/** The favorites view as URL parameters, leaving out defaults. The inverse of parseFavoritesQuery. */
export const serializeFavoritesQuery = (query: FavoritesQuery): Record<string, string> => {
  const params: Record<string, string> = {};

  if (query.shared !== null) params['fav'] = serializeFav(query.shared);
  if (query.sort !== null) {
    params['sort'] = query.sort.key;
    params['dir'] = query.sort.direction;
  }
  if (query.page > 1) params['page'] = String(query.page);
  if (query.pageSize !== DEFAULT_PAGE_SIZE) params['size'] = String(query.pageSize);

  return params;
};
