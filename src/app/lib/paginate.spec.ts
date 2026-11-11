import { paginate } from './paginate';

const numbers = (count: number): number[] => Array.from({ length: count }, (_, index) => index + 1);

describe('paginate', () => {
  it('returns the first page', () => {
    const result = paginate(numbers(25), 1, 10);

    expect(result.rows).toEqual(numbers(10));
    expect(result).toMatchObject({ page: 1, pageCount: 3, total: 25 });
  });

  it('returns a short last page', () => {
    const result = paginate(numbers(25), 3, 10);

    expect(result.rows).toEqual([21, 22, 23, 24, 25]);
    expect(result.page).toBe(3);
  });

  it('clamps a page past the end to the last page', () => {
    const result = paginate(numbers(25), 999, 10);

    expect(result.page).toBe(3);
    expect(result.rows).toEqual([21, 22, 23, 24, 25]);
  });

  it.each([0, -4, Number.NaN, 1.7])('clamps the bad page number %j into range', (page) => {
    const result = paginate(numbers(25), page, 10);

    expect(result.page).toBeGreaterThanOrEqual(1);
    expect(result.page).toBeLessThanOrEqual(result.pageCount);
    expect(result.rows.length).toBeGreaterThan(0);
  });

  it('gives one empty page when there are no rows', () => {
    expect(paginate([], 1, 10)).toEqual({ rows: [], page: 1, pageCount: 1, total: 0 });
  });

  it('copes with a page size of zero or a negative one', () => {
    expect(paginate(numbers(3), 1, 0).rows).toEqual([1]);
    expect(paginate(numbers(3), 1, -5).rows).toEqual([1]);
  });

  it('does not modify the input', () => {
    const input = numbers(5);

    paginate(input, 2, 2);

    expect(input).toEqual(numbers(5));
  });
});
