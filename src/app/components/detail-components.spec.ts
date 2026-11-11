import { TestBed } from '@angular/core/testing';
import { NutritionFacts } from '../models/product';
import { makeProduct } from '../testing/fixtures';
import { NutritionPanel } from './nutrition-panel';
import { ProductDetail } from './product-detail';

const text = (element: Element | null): string =>
  (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

const label = (overrides: Partial<NutritionFacts> = {}): NutritionFacts => ({
  preparation: null,
  servingSize: '12 fl oz',
  servingsPerPackage: 'about 6',
  nutrients: [
    { name: 'Calories', amount: 140, unit: 'kcal', dailyValuePercent: null },
    { name: 'Sodium', amount: 60, unit: 'mg', dailyValuePercent: 3 },
    { name: 'Calcium', amount: null, unit: '', dailyValuePercent: 10 },
  ],
  ...overrides,
});

describe('NutritionPanel', () => {
  const create = (nutrition: NutritionFacts[], ingredients: string | null = null) => {
    const fixture = TestBed.createComponent(NutritionPanel);
    fixture.componentRef.setInput('nutrition', nutrition);
    fixture.componentRef.setInput('ingredients', ingredients);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const rows = (root: HTMLElement) =>
    [...root.querySelectorAll('tbody tr')].map((row) =>
      [...row.children].map((cell) => text(cell)),
    );

  it('says so when the product has no nutrition information', () => {
    const root = create([]);

    expect(text(root)).toContain('No nutrition information is available for this product.');
    expect(root.querySelector('table')).toBeNull();
  });

  it('shows the serving details and one row per nutrient', () => {
    const root = create([label()]);

    expect(text(root)).toContain('Serving size 12 fl oz');
    expect(text(root)).toContain('Servings per package about 6');
    expect(rows(root)).toEqual([
      ['Calories', '140 kcal', '—'],
      ['Sodium', '60 mg', '3%'],
      ['Calcium', '—', '10%'],
    ]);
  });

  it('explains that nutrients without a value are left out, but only when there is a label', () => {
    expect(text(create([label()]))).toContain('Nutrients with no listed value are left out.');
    expect(text(create([]))).not.toContain('left out');
  });

  it('shows a genuine zero as 0, not as a dash', () => {
    const root = create([
      label({ nutrients: [{ name: 'Trans Fat', amount: 0, unit: 'g', dailyValuePercent: null }] }),
    ]);

    expect(rows(root)).toEqual([['Trans Fat', '0 g', '—']]);
  });

  it('leaves out serving lines the data does not give', () => {
    const root = create([label({ servingSize: null, servingsPerPackage: null })]);

    expect(root.querySelector('.serving')).toBeNull();
  });

  it('says when a label lists no values', () => {
    const root = create([label({ nutrients: [] })]);

    expect(text(root)).toContain('This label lists no nutrient values.');
    expect(root.querySelector('table')).toBeNull();
  });

  it('names each label when there are several', () => {
    const root = create([label({ preparation: 'Prepared' }), label({ preparation: 'Unprepared' })]);

    expect([...root.querySelectorAll('h3')].map((heading) => text(heading))).toEqual([
      'Prepared',
      'Unprepared',
    ]);
    expect(root.querySelectorAll('table')).toHaveLength(2);
  });

  it('shows the ingredients, or says there are none', () => {
    expect(text(create([], 'Water, Sugar.'))).toContain('Water, Sugar.');
    expect(text(create([]))).toContain('No ingredient list is available for this product.');
  });
});

describe('ProductDetail', () => {
  const full = makeProduct({
    description: 'Cola',
    brand: 'Fizzco',
    category: 'soda',
    departments: ['Beverages', 'Soft Drinks'],
    size: '12 oz',
    rating: 4.25,
    reviewCount: 1234,
    caloriesPerServing: 140,
    temperature: 'ambient',
    countryOrigin: 'UNITED STATES',
    imageUrl: 'https://example.test/large.jpg',
    thumbnailUrl: 'https://example.test/thumb.jpg',
    ingredients: 'Water',
    nutrition: [label()],
  });
  const sparse = makeProduct({
    description: 'Mystery',
    brand: null,
    size: null,
    rating: null,
    reviewCount: 0,
    caloriesPerServing: null,
    temperature: null,
    countryOrigin: null,
    imageUrl: null,
    thumbnailUrl: null,
    nutrition: [],
    ingredients: null,
  });

  const create = (product = full, isFavorite = false) => {
    const fixture = TestBed.createComponent(ProductDetail);
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('isFavorite', isFavorite);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggles = vi.fn();
    fixture.componentInstance.favoriteToggle.subscribe(toggles);
    return { fixture, root, toggles };
  };

  const facts = (root: HTMLElement) =>
    Object.fromEntries(
      [...root.querySelectorAll('.facts > div')].map((row) => [
        text(row.querySelector('dt')),
        text(row.querySelector('dd')),
      ]),
    );

  it('shows the product, its facts and its rating', () => {
    const { root } = create();

    expect(text(root.querySelector('h1'))).toBe('Cola');
    expect(text(root.querySelector('.brand'))).toBe('Fizzco');
    expect(text(root.querySelector('.rating'))).toBe('4.3 out of 5 · 1,234 reviews');
    expect(facts(root)).toMatchObject({
      Category: 'Soda',
      Department: 'Beverages, Soft Drinks',
      Size: '12 oz',
      Storage: 'Ambient',
      'Country of origin': 'United States',
      'Calories per serving': '140',
    });
  });

  it('uses the large picture, described by the product name', () => {
    const image = create().root.querySelector('img')!;

    expect(image.getAttribute('src')).toBe('https://example.test/large.jpg');
    expect(image.getAttribute('alt')).toBe('Cola');
  });

  it('falls back to the thumbnail when there is no large picture', () => {
    const { root } = create(
      makeProduct({ imageUrl: null, thumbnailUrl: 'https://example.test/t.jpg' }),
    );

    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://example.test/t.jpg');
  });

  it('shows a placeholder, not a broken image, when there is no picture or it fails to load', () => {
    const { fixture, root } = create();

    root.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(root.querySelector('img')).toBeNull();
    expect(text(root.querySelector('.no-picture'))).toContain('No picture available');
    expect(text(create(sparse).root.querySelector('.no-picture'))).toContain(
      'No picture available',
    );
  });

  it('tries the picture again when it is given a different product', () => {
    const { fixture, root } = create();
    root.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    fixture.componentRef.setInput(
      'product',
      makeProduct({ imageUrl: 'https://example.test/b.jpg' }),
    );
    fixture.detectChanges();

    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://example.test/b.jpg');
  });

  it('shows dashes and notes for everything the data does not have', () => {
    const { root } = create(sparse);

    expect(root.querySelector('.brand')).toBeNull();
    expect(text(root.querySelector('.rating'))).toBe('No reviews yet');
    expect(facts(root)).toMatchObject({
      Size: '—',
      Storage: '—',
      'Country of origin': '—',
      'Calories per serving': '—',
    });
    expect(facts(root)['Department']).toBeUndefined();
    expect(text(root)).toContain('No nutrition information is available for this product.');
  });

  it('says "1 review" for a single review', () => {
    const { root } = create(makeProduct({ rating: 5, reviewCount: 1 }));

    expect(text(root.querySelector('.rating'))).toBe('5.0 out of 5 · 1 review');
  });

  it('shows whether it is a favorite, and reports a click without changing itself', () => {
    const { fixture, root, toggles } = create(full, false);
    const heart = root.querySelector('app-favorite-button button')!;

    expect(heart.getAttribute('aria-pressed')).toBe('false');
    expect(text(root.querySelector('.favorite'))).toContain('Add to favorites');

    (heart as HTMLElement).click();
    fixture.detectChanges();

    expect(toggles).toHaveBeenCalledTimes(1);
    expect(heart.getAttribute('aria-pressed')).toBe('false');

    fixture.componentRef.setInput('isFavorite', true);
    fixture.detectChanges();
    expect(heart.getAttribute('aria-pressed')).toBe('true');
    expect(text(root.querySelector('.favorite'))).toContain('In your favorites');
  });

  it('includes the nutrition panel', () => {
    expect(text(create().root.querySelector('app-nutrition-panel'))).toContain('Sodium');
  });
});
