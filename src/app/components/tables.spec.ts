import { TestBed } from '@angular/core/testing';
import { BrandSummaryRow } from '../lib/brands';
import { Product } from '../models/product';
import { makeProduct } from '../testing/fixtures';
import { BrandSummaryTable } from './brand-summary-table';
import { ProductTable } from './product-table';

const cellText = (row: Element, column: string): string =>
  (row.querySelector(`.mat-column-${column}`)?.textContent ?? '').replace(/\s+/g, ' ').trim();

const dataRows = (root: HTMLElement): Element[] => [...root.querySelectorAll('tr.mat-mdc-row')];

const headerFor = (root: HTMLElement, label: string): HTMLElement =>
  [...root.querySelectorAll<HTMLElement>('th.mat-mdc-header-cell')].find((th) =>
    (th.textContent ?? '').includes(label),
  )!;

describe('ProductTable', () => {
  const full = makeProduct({
    description: 'Cola',
    brand: 'Fizzco',
    category: 'soda',
    size: '12 oz',
    rating: 4.25,
    reviewCount: 1234,
    caloriesPerServing: 140,
    thumbnailUrl: 'https://example.test/cola.jpg',
  });
  const sparse = makeProduct({
    description: 'Mystery',
    brand: null,
    size: null,
    rating: null,
    reviewCount: 0,
    caloriesPerServing: null,
    thumbnailUrl: null,
  });

  const create = (rows: Product[], favoriteKeys: string[] = []) => {
    const fixture = TestBed.createComponent(ProductTable);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('favoriteKeys', new Set(favoriteKeys));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const sorts: unknown[] = [];
    const toggles: Product[] = [];
    const opens: Product[] = [];
    fixture.componentInstance.sortChange.subscribe((sort) => sorts.push(sort));
    fixture.componentInstance.favoriteToggle.subscribe((product) => toggles.push(product));
    fixture.componentInstance.open.subscribe((product) => opens.push(product));
    return { fixture, root, sorts, toggles, opens };
  };

  it('shows every column for a complete product', () => {
    const { root } = create([full]);
    const [row] = dataRows(root);

    expect(cellText(row!, 'description')).toBe('Cola');
    expect(cellText(row!, 'brand')).toBe('Fizzco');
    expect(cellText(row!, 'category')).toBe('Soda');
    expect(cellText(row!, 'size')).toBe('12 oz');
    expect(cellText(row!, 'rating')).toBe('4.3');
    expect(cellText(row!, 'reviewCount')).toBe('1,234');
    expect(cellText(row!, 'calories')).toBe('140');
    expect(row!.querySelector('img')?.getAttribute('src')).toBe('https://example.test/cola.jpg');
  });

  it('shows a dash for missing values instead of crashing', () => {
    const { root } = create([sparse]);
    const [row] = dataRows(root);

    expect(cellText(row!, 'brand')).toBe('—');
    expect(cellText(row!, 'size')).toBe('—');
    expect(cellText(row!, 'rating')).toBe('—');
    expect(cellText(row!, 'calories')).toBe('—');
    expect(cellText(row!, 'reviewCount')).toBe('0');
    expect(row!.querySelector('img')).toBeNull();
  });

  it('shows one row per product it is given, in order', () => {
    const { root } = create([full, sparse]);

    expect(dataRows(root).map((row) => cellText(row, 'description'))).toEqual(['Cola', 'Mystery']);
  });

  it('marks the rows that are favorites', () => {
    const { root } = create([full, sparse], [full.key]);
    const pressed = dataRows(root).map((row) =>
      row.querySelector('app-favorite-button button')?.getAttribute('aria-pressed'),
    );

    expect(pressed).toEqual(['true', 'false']);
  });

  it('reports the product whose heart was clicked', () => {
    const { root, toggles } = create([full, sparse]);

    dataRows(root)[1]!.querySelector<HTMLElement>('app-favorite-button button')!.click();

    expect(toggles).toEqual([sparse]);
  });

  it('reports the product whose description was clicked, and nothing else', () => {
    const { root, opens, toggles } = create([full, sparse]);

    dataRows(root)[0]!.querySelector<HTMLElement>('button.open')!.click();

    expect(opens).toEqual([full]);
    expect(toggles).toEqual([]);
  });

  it('reports a sort when a column header is clicked, then descending, then off', () => {
    const { fixture, root, sorts } = create([full, sparse]);

    headerFor(root, 'Rating').click();
    fixture.componentRef.setInput('sort', { key: 'rating', direction: 'asc' });
    fixture.detectChanges();
    headerFor(root, 'Rating').click();
    fixture.componentRef.setInput('sort', { key: 'rating', direction: 'desc' });
    fixture.detectChanges();
    headerFor(root, 'Rating').click();

    expect(sorts).toEqual([
      { key: 'rating', direction: 'asc' },
      { key: 'rating', direction: 'desc' },
      null,
    ]);
  });

  it('reflects the sort it is given in the header', () => {
    const { fixture, root } = create([full, sparse]);

    fixture.componentRef.setInput('sort', { key: 'brand', direction: 'desc' });
    fixture.detectChanges();

    expect(headerFor(root, 'Brand').getAttribute('aria-sort')).toBe('descending');
    expect(headerFor(root, 'Size').getAttribute('aria-sort')).toBe('none');
  });

  describe('when removable', () => {
    const createRemovable = (rows: Product[]) => {
      const fixture = TestBed.createComponent(ProductTable);
      fixture.componentRef.setInput('rows', rows);
      fixture.componentRef.setInput('removable', true);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const removed: Product[] = [];
      fixture.componentInstance.remove.subscribe((product) => removed.push(product));
      return { root, removed };
    };

    it('shows a remove button in place of the heart', () => {
      const { root } = createRemovable([full]);
      const [row] = dataRows(root);

      expect(row!.querySelector('app-favorite-button')).toBeNull();
      expect(row!.querySelector('.mat-column-remove button')!.getAttribute('aria-label')).toBe(
        'Remove Cola from favorites',
      );
    });

    it('reports the product whose remove button was clicked', () => {
      const { root, removed } = createRemovable([full, sparse]);

      dataRows(root)[1]!.querySelector<HTMLElement>('.mat-column-remove button')!.click();

      expect(removed).toEqual([sparse]);
    });
  });
});

describe('BrandSummaryTable', () => {
  const rows: BrandSummaryRow[] = [
    { brand: 'Acme', count: 1200, averageRating: 4.46 },
    { brand: 'Globex', count: 3, averageRating: null },
  ];

  const create = (selected: string[] = []) => {
    const fixture = TestBed.createComponent(BrandSummaryTable);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('selected', selected);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggles: string[] = [];
    const sorts: unknown[] = [];
    fixture.componentInstance.brandToggle.subscribe((brand) => toggles.push(brand));
    fixture.componentInstance.sortChange.subscribe((sort) => sorts.push(sort));
    return { root, toggles, sorts };
  };

  it('shows each brand with its count and average rating', () => {
    const { root } = create();
    const [acme, globex] = dataRows(root);

    expect(cellText(acme!, 'brand')).toBe('Acme');
    expect(cellText(acme!, 'count')).toBe('1,200');
    expect(cellText(acme!, 'averageRating')).toBe('4.5');
    expect(cellText(globex!, 'averageRating')).toBe('—');
  });

  it('shows how many brands there are', () => {
    const { root } = create();

    expect(root.querySelector('.heading')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Brands (2)',
    );
  });

  it('ticks the brands that are selected', () => {
    const { root } = create(['Globex']);
    const ticked = dataRows(root).map(
      (row) => row.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked,
    );

    expect(ticked).toEqual([false, true]);
  });

  it('reports the brand that was ticked', () => {
    const { root, toggles } = create();

    dataRows(root)[0]!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();

    expect(toggles).toEqual(['Acme']);
  });

  it('reports a sort when a header is clicked', () => {
    const { root, sorts } = create();

    headerFor(root, 'Products').click();

    expect(sorts).toEqual([{ key: 'count', direction: 'asc' }]);
  });
});
