import { createDefaultQuery } from '../models/query';
import { applyQueryPatch, clearFilters, hasActiveFilters } from './query-state';

describe('applyQueryPatch', () => {
  it('applies the change', () => {
    const result = applyQueryPatch(createDefaultQuery(), { search: 'cola' });

    expect(result.search).toBe('cola');
  });

  it('sends the user back to page 1 for any change', () => {
    const onPage5 = { ...createDefaultQuery(), page: 5 };

    expect(applyQueryPatch(onPage5, { search: 'cola' }).page).toBe(1);
    expect(applyQueryPatch(onPage5, { sort: { key: 'brand', direction: 'asc' } }).page).toBe(1);
  });

  it('keeps the page the paginator asks for', () => {
    expect(applyQueryPatch(createDefaultQuery(), { page: 7 }).page).toBe(7);
  });

  it('does not modify the original query', () => {
    const original = createDefaultQuery();

    applyQueryPatch(original, { search: 'cola', page: 3 });

    expect(original).toEqual(createDefaultQuery());
  });
});

describe('hasActiveFilters', () => {
  it('is false for the default query', () => {
    expect(hasActiveFilters(createDefaultQuery())).toBe(false);
  });

  it('ignores sorting and paging', () => {
    const query = {
      ...createDefaultQuery(),
      sort: { key: 'rating' as const, direction: 'desc' as const },
      page: 4,
      pageSize: 50,
    };

    expect(hasActiveFilters(query)).toBe(false);
  });

  it.each([
    ['category', { category: 'soda' as const }],
    ['search', { search: 'cola' }],
    ['brands', { brands: ['Acme'] }],
    ['minimum rating', { minRating: 4 }],
    ['temperature', { temperature: 'frozen' as const }],
    ['nutrition', { hasNutrition: true }],
  ])('is true when %s is set', (_label, change) => {
    expect(hasActiveFilters({ ...createDefaultQuery(), ...change })).toBe(true);
  });
});

describe('clearFilters', () => {
  it('resets the filters and the page but keeps sorting and page size', () => {
    const query = {
      ...createDefaultQuery(),
      category: 'soda' as const,
      search: 'cola',
      brands: ['Acme'],
      minRating: 4,
      temperature: 'frozen' as const,
      hasNutrition: true,
      sort: { key: 'rating' as const, direction: 'desc' as const },
      brandSort: { key: 'count' as const, direction: 'asc' as const },
      page: 6,
      pageSize: 50,
    };

    const cleared = clearFilters(query);

    expect(hasActiveFilters(cleared)).toBe(false);
    expect(cleared).toEqual({
      ...createDefaultQuery(),
      sort: query.sort,
      brandSort: query.brandSort,
      pageSize: 50,
    });
  });
});
