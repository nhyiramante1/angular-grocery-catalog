import { Product } from '../models/product';
import { ProductSortKey, SortState } from '../models/query';

export type SortValue = string | number | null | undefined;

// Built once. `numeric` makes "2 liter" sort before "12 oz"; `base` ignores case and accents.
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** Empty strings and NaN count as missing along with null and undefined. */
const hasValue = (value: SortValue): value is string | number =>
  value !== null && value !== undefined && value !== '' && !Number.isNaN(value);

const compareValues = (a: string | number, b: string | number): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));

/**
 * Returns a sorted copy. Missing values go last in both directions. Rows with equal values keep
 * their original order. A null sort returns the rows in their original order.
 *
 * Each row's value is read once up front instead of inside the comparator, which would
 * otherwise run it tens of thousands of times for a few thousand rows.
 */
export const sortRows = <T, K extends string>(
  rows: readonly T[],
  sort: SortState<K> | null,
  getValue: (row: T, key: K) => SortValue,
): T[] => {
  if (sort === null) {
    return [...rows];
  }
  const sign = sort.direction === 'asc' ? 1 : -1;
  const decorated = rows.map((row) => ({ row, value: getValue(row, sort.key) }));

  decorated.sort((a, b) => {
    if (!hasValue(a.value)) {
      return hasValue(b.value) ? 1 : 0;
    }
    if (!hasValue(b.value)) {
      return -1;
    }
    return sign * compareValues(a.value, b.value);
  });

  return decorated.map(({ row }) => row);
};

export const productSortValue = (product: Product, key: ProductSortKey): SortValue => {
  switch (key) {
    case 'description':
      return product.description;
    case 'brand':
      return product.brand;
    case 'category':
      return product.category;
    case 'size':
      return product.size;
    case 'rating':
      return product.rating;
    case 'reviewCount':
      return product.reviewCount;
    case 'calories':
      return product.caloriesPerServing;
  }
};
