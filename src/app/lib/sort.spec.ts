import { makeProduct } from '../testing/fixtures';
import { SortState } from '../models/query';
import { productSortValue, sortRows } from './sort';

interface Row {
  name: string | null;
  amount: number | null;
}

const rows = (...values: [string | null, number | null][]): Row[] =>
  values.map(([name, amount]) => ({ name, amount }));

const byName = (row: Row, key: 'name' | 'amount') => row[key];

const names = (sorted: Row[]): (string | null)[] => sorted.map((row) => row.name);

const asc = (key: 'name' | 'amount'): SortState<'name' | 'amount'> => ({ key, direction: 'asc' });
const desc = (key: 'name' | 'amount'): SortState<'name' | 'amount'> => ({ key, direction: 'desc' });

describe('sortRows', () => {
  it('sorts numbers by value, not as text', () => {
    const input = rows(['a', 10], ['b', 9], ['c', 100]);

    expect(names(sortRows(input, asc('amount'), byName))).toEqual(['b', 'a', 'c']);
  });

  it('sorts descending', () => {
    const input = rows(['a', 10], ['b', 9], ['c', 100]);

    expect(names(sortRows(input, desc('amount'), byName))).toEqual(['c', 'a', 'b']);
  });

  it('sorts text ignoring case', () => {
    const input = rows(['banana', 1], ['Apple', 2], ['cherry', 3]);

    expect(names(sortRows(input, asc('name'), byName))).toEqual(['Apple', 'banana', 'cherry']);
  });

  it('sorts embedded numbers by value, so "2 liter" comes before "12 oz"', () => {
    const input = rows(['12 oz', 1], ['2 liter', 2], ['6 oz', 3]);

    expect(names(sortRows(input, asc('name'), byName))).toEqual(['2 liter', '6 oz', '12 oz']);
  });

  it.each([
    ['ascending', asc('amount')],
    ['descending', desc('amount')],
  ])('puts missing values last when %s', (_label, sort) => {
    const input = rows(['none', null], ['low', 1], ['high', 5], ['also none', null]);

    const sorted = names(sortRows(input, sort, byName));

    expect(sorted.slice(2).sort()).toEqual(['also none', 'none']);
    expect(sorted.slice(0, 2)).toEqual(
      sort.direction === 'asc' ? ['low', 'high'] : ['high', 'low'],
    );
  });

  it('counts an empty string and NaN as missing', () => {
    const input = [
      { name: '', amount: Number.NaN },
      { name: 'real', amount: 3 },
    ];

    expect(sortRows(input, asc('name'), byName)[0]?.name).toBe('real');
    expect(sortRows(input, asc('amount'), byName)[0]?.name).toBe('real');
  });

  it('treats zero as a real value, not a missing one', () => {
    const input = rows(['none', null], ['zero', 0], ['one', 1]);

    expect(names(sortRows(input, asc('amount'), byName))).toEqual(['zero', 'one', 'none']);
  });

  it('keeps equal rows in their original order', () => {
    const input = rows(['first', 1], ['second', 1], ['third', 1]);

    expect(names(sortRows(input, asc('amount'), byName))).toEqual(['first', 'second', 'third']);
    expect(names(sortRows(input, desc('amount'), byName))).toEqual(['first', 'second', 'third']);
  });

  it('returns a copy in the original order when sorting is off', () => {
    const input = rows(['b', 2], ['a', 1]);

    const result = sortRows(input, null, byName);

    expect(result).toEqual(input);
    expect(result).not.toBe(input);
  });

  it('does not modify the input', () => {
    const input = rows(['b', 2], ['a', 1]);

    sortRows(input, asc('name'), byName);

    expect(names(input)).toEqual(['b', 'a']);
  });

  it('reads each row value once, not once per comparison', () => {
    const input = rows(['d', 4], ['c', 3], ['b', 2], ['a', 1]);
    const getValue = vi.fn(byName);

    sortRows(input, asc('amount'), getValue);

    expect(getValue).toHaveBeenCalledTimes(input.length);
  });
});

describe('productSortValue', () => {
  it('reads the field each key names', () => {
    const product = makeProduct({
      description: 'Cola',
      brand: 'Fizzco',
      category: 'soda',
      size: '12 oz',
      rating: 4.2,
      reviewCount: 17,
      caloriesPerServing: 140,
    });

    expect(productSortValue(product, 'description')).toBe('Cola');
    expect(productSortValue(product, 'brand')).toBe('Fizzco');
    expect(productSortValue(product, 'category')).toBe('soda');
    expect(productSortValue(product, 'size')).toBe('12 oz');
    expect(productSortValue(product, 'rating')).toBe(4.2);
    expect(productSortValue(product, 'reviewCount')).toBe(17);
    expect(productSortValue(product, 'calories')).toBe(140);
  });

  it('sorts products with no calorie data last', () => {
    const products = [
      makeProduct({ caloriesPerServing: null }),
      makeProduct({ caloriesPerServing: 300 }),
      makeProduct({ caloriesPerServing: 50 }),
    ];

    const sorted = sortRows(products, { key: 'calories', direction: 'asc' }, productSortValue);

    expect(sorted.map((product) => product.caloriesPerServing)).toEqual([50, 300, null]);
  });
});
