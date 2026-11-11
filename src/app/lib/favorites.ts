import { Category, FavoriteRef, isCategory, isProductId, productKey } from '../models/product';

const MAX_SHARED_FAVORITES = 1000;
const MAX_SHARED_PARAM_LENGTH = 20_000;

const dedupe = (refs: readonly FavoriteRef[]): FavoriteRef[] => {
  const seen = new Set<string>();
  return refs.filter(({ category, id }) => {
    const key = productKey(category, id);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
};

/**
 * Reads the `fav` URL parameter, formatted like `soda:<id>,<id>;chips:<id>`.
 *
 * Returns null when the parameter is absent, and an array (possibly empty) when it is present,
 * so the page can tell "no shared link" from "a shared link with nothing usable in it". Bad
 * groups and bad ids are dropped one by one rather than rejecting the whole link.
 */
export const parseFav = (raw: string | null): FavoriteRef[] | null => {
  if (raw === null) {
    return null;
  }
  if (raw.length > MAX_SHARED_PARAM_LENGTH) {
    return [];
  }

  const refs = raw.split(';').flatMap((group): FavoriteRef[] => {
    const [category, ids, ...extra] = group.split(':');
    if (!isCategory(category) || ids === undefined || extra.length > 0) {
      return [];
    }
    return ids
      .split(',')
      .filter(isProductId)
      .map((id) => ({ category, id }));
  });

  return dedupe(refs).slice(0, MAX_SHARED_FAVORITES);
};

/** The inverse of parseFav: groups ids by category, in the order categories first appear. */
export const serializeFav = (refs: readonly FavoriteRef[]): string => {
  const idsByCategory = refs.reduce((groups, { category, id }) => {
    const ids = groups.get(category) ?? [];
    ids.push(id);
    return groups.set(category, ids);
  }, new Map<Category, string[]>());

  return [...idsByCategory].map(([category, ids]) => `${category}:${ids.join(',')}`).join(';');
};

/** Reads the favorites saved in localStorage. Corrupt or foreign data gives an empty list. */
export const parseStoredFavorites = (json: string | null): FavoriteRef[] => {
  if (json === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const valid = parsed.flatMap((item): FavoriteRef[] =>
      item !== null &&
      typeof item === 'object' &&
      isCategory(item.category) &&
      typeof item.id === 'string' &&
      isProductId(item.id)
        ? [{ category: item.category, id: item.id }]
        : [],
    );
    return dedupe(valid);
  } catch {
    return [];
  }
};

export const serializeStoredFavorites = (refs: readonly FavoriteRef[]): string =>
  JSON.stringify(refs);

/** Adds the incoming favorites after the existing ones, skipping any already present. */
export const mergeFavorites = (
  existing: readonly FavoriteRef[],
  incoming: readonly FavoriteRef[],
): FavoriteRef[] => dedupe([...existing, ...incoming]);

/** The list without the given favorite. Unchanged if it was not there. */
export const removeFavorite = (list: readonly FavoriteRef[], ref: FavoriteRef): FavoriteRef[] => {
  const key = productKey(ref.category, ref.id);
  return list.filter((item) => productKey(item.category, item.id) !== key);
};

/** Removes the favorite if it is in the list, otherwise adds it at the end. */
export const toggleFavorite = (list: readonly FavoriteRef[], ref: FavoriteRef): FavoriteRef[] => {
  const key = productKey(ref.category, ref.id);
  const present = list.some((item) => productKey(item.category, item.id) === key);
  return present
    ? list.filter((item) => productKey(item.category, item.id) !== key)
    : [...list, { category: ref.category, id: ref.id }];
};

/** The categories a list of favorites needs loaded, each once, in the order they first appear. */
export const categoriesOf = (refs: readonly FavoriteRef[]): Category[] => [
  ...new Set(refs.map(({ category }) => category)),
];

/** Favorites matched to products, plus the ones whose product could not be found. */
export interface ResolvedFavorites<P> {
  /** In the order of the favorites list. */
  products: P[];
  /** Favorites whose category file loaded but does not contain the id. */
  unavailable: FavoriteRef[];
}

/**
 * Turns favorites into products. `find` returns the product, `undefined` when its category has
 * not loaded yet (so it can neither be shown nor called missing), or null when the category
 * loaded and the product is not in it.
 */
export const resolveFavorites = <P>(
  refs: readonly FavoriteRef[],
  find: (ref: FavoriteRef) => P | null | undefined,
): ResolvedFavorites<P> =>
  refs.reduce<ResolvedFavorites<P>>(
    (resolved, ref) => {
      const product = find(ref);
      if (product === null) {
        resolved.unavailable.push(ref);
      } else if (product !== undefined) {
        resolved.products.push(product);
      }
      return resolved;
    },
    { products: [], unavailable: [] },
  );
