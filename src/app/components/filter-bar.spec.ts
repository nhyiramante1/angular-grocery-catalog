import { TestBed } from '@angular/core/testing';
import { ProductQuery, createDefaultQuery } from '../models/query';
import { FilterBar } from './filter-bar';

describe('FilterBar', () => {
  afterEach(() => vi.useRealTimers());

  const create = (query: ProductQuery = createDefaultQuery(), hasActiveFilters = false) => {
    const fixture = TestBed.createComponent(FilterBar);
    fixture.componentRef.setInput('query', query);
    fixture.componentRef.setInput('brandOptions', ['Zed', 'Acme']);
    fixture.componentRef.setInput('hasActiveFilters', hasActiveFilters);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const changes: Partial<ProductQuery>[] = [];
    const clears = vi.fn();
    fixture.componentInstance.queryChange.subscribe((change) => changes.push(change));
    fixture.componentInstance.clear.subscribe(clears);
    const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    const type = (value: string) => {
      search.value = value;
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { fixture, root, changes, clears, search, type };
  };

  describe('search box', () => {
    beforeEach(() => vi.useFakeTimers());

    it('shows the search text from the query', () => {
      const { search } = create({ ...createDefaultQuery(), search: 'cola' });

      expect(search.value).toBe('cola');
    });

    it('waits for a pause in typing before reporting a change', () => {
      const { changes, type } = create();

      type('c');
      type('co');
      type('cola');
      vi.advanceTimersByTime(299);
      expect(changes).toEqual([]);
      vi.advanceTimersByTime(1);

      expect(changes).toEqual([{ search: 'cola' }]);
    });

    it('reports the trimmed text', () => {
      const { changes, type } = create();

      type('  cola  ');
      vi.advanceTimersByTime(300);

      expect(changes).toEqual([{ search: 'cola' }]);
    });

    it('does not report when the text matches what the URL already has', () => {
      const { changes, type } = create({ ...createDefaultQuery(), search: 'cola' });

      type('cola ');
      vi.advanceTimersByTime(300);

      expect(changes).toEqual([]);
    });

    it('follows the query when it changes elsewhere, such as Back or Clear filters', () => {
      const { fixture, search, changes } = create({ ...createDefaultQuery(), search: 'cola' });

      fixture.componentRef.setInput('query', createDefaultQuery());
      fixture.detectChanges();
      vi.advanceTimersByTime(300);

      expect(search.value).toBe('');
      expect(changes).toEqual([]);
    });
  });

  describe('Clear filters button', () => {
    it('is hidden when there is nothing to clear', () => {
      const { root } = create(createDefaultQuery(), false);

      expect(root.querySelector('button[mat-stroked-button]')).toBeNull();
    });

    it('is shown when filters are active, and reports clicks', () => {
      const { root, clears } = create({ ...createDefaultQuery(), minRating: 4 }, true);

      root.querySelector<HTMLElement>('button[mat-stroked-button]')!.click();

      expect(clears).toHaveBeenCalledTimes(1);
    });
  });

  it('reports the nutrition toggle', () => {
    const { root, changes } = create();

    root.querySelector<HTMLElement>('mat-slide-toggle button')!.click();

    expect(changes).toEqual([{ hasNutrition: true }]);
  });

  it('keeps a selected brand in its list even if the options no longer include it', () => {
    const { fixture } = create({ ...createDefaultQuery(), brands: ['Gone'] });

    const choices = (fixture.componentInstance as unknown as { brandChoices: () => string[] })
      .brandChoices;

    expect(choices()).toEqual(['Acme', 'Gone', 'Zed']);
  });
});
