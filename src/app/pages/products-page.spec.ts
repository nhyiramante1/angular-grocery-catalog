import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CATEGORIES } from '../models/product';
import { FavoritesStore } from '../services/favorites-store';
import { categoryOf, failedResponse, okResponse } from '../testing/fixtures';
import { ProductsPage } from './products-page';

/** Four products per category: ids are digits, and names say which category and slot they are. */
const PER_CATEGORY = 4;

const productsIn = (category: string, index: number) =>
  Array.from({ length: PER_CATEGORY }, (_, slot) => ({
    productId: String(1000 + index * 100 + slot),
    description: `${category} item ${slot}`,
    brand: slot === 3 ? null : slot % 2 === 0 ? 'Acme' : 'Globex',
    temperature: { indicator: 'Ambient' },
    items: [{ size: '12 oz' }],
    ratingsAndReviews: { averageOverallRating: slot, totalReviewCount: slot * 10 },
    nutritionInformation:
      slot % 2 === 0 ? [{ nutrients: [{ code: 'ENER-', quantity: 100 + slot * 50 }] }] : null,
    images: [],
  }));

const catalog = (category: string) => ({
  data: productsIn(
    category,
    Math.max(
      0,
      CATEGORIES.findIndex((name) => name === category),
    ),
  ),
});

/** The id of the product in a given slot of the soda file. */
const sodaId = (slot: number): string => String(1000 + CATEGORIES.indexOf('soda') * 100 + slot);

type Respond = (category: string) => Response | Promise<Response>;

/** Stands in for the detail page, so these tests only check where the products page sends you. */
@Component({ template: 'detail' })
class DetailStub {}

describe('ProductsPage', () => {
  let respond: Respond;
  let fetchMock: ReturnType<typeof vi.fn>;
  let harness: RouterTestingHarness;
  let root: HTMLElement;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    respond = (category) => okResponse(catalog(category));
    fetchMock = vi.fn((url: string) => Promise.resolve(respond(categoryOf(url))));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  /** Lets requests finish and the page redraw. */
  const settle = async () => {
    for (let round = 0; round < 6; round++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      harness.detectChanges();
    }
  };

  const open = async (url: string) => {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          { path: 'products', component: ProductsPage },
          { path: 'product/:id', component: DetailStub },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
    await harness.navigateByUrl(url, ProductsPage);
    root = harness.routeNativeElement as HTMLElement;
    await settle();
  };

  const text = (selector: string) =>
    (root.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();

  const rows = () => [...root.querySelectorAll('app-product-table tr.mat-mdc-row')];
  const cell = (row: Element, column: string) =>
    (row.querySelector(`.mat-column-${column}`)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const names = () => rows().map((row) => cell(row, 'description'));
  const header = (label: string) =>
    [...root.querySelectorAll<HTMLElement>('app-product-table th')].find((th) =>
      (th.textContent ?? '').includes(label),
    )!;
  const queryParams = () => router.parseUrl(router.url).queryParams;

  describe('the data', () => {
    it('shows how many products match out of how many there are, one page at a time', async () => {
      await open('/products?size=10');

      expect(text('app-result-count')).toBe(`Showing 52 of 52 products`);
      expect(rows()).toHaveLength(10);
    });

    it('loads only the category named in the URL', async () => {
      await open('/products?cat=soda');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]![0]).toContain('/soda.json');
      expect(text('app-result-count')).toBe('Showing 4 of 4 products');
    });

    it('shows a loading view until the first products arrive', async () => {
      respond = () => new Promise<Response>(() => undefined);
      await open('/products?cat=soda');

      expect(text('app-status-views')).toContain('Loading products');
      expect(root.querySelector('app-product-table')).toBeNull();
    });
  });

  describe('what the URL controls', () => {
    it('filters by the search text', async () => {
      await open('/products?cat=soda&q=item%202');

      expect(names()).toEqual(['soda item 2']);
      expect(text('app-result-count')).toBe('Showing 1 of 4 products');
    });

    it('filters by minimum rating, leaving out unrated products', async () => {
      await open('/products?cat=soda&minRating=2');

      expect(names().sort()).toEqual(['soda item 2', 'soda item 3']);
    });

    it('filters to products with nutrition info', async () => {
      await open('/products?cat=soda&nutrition=1');

      expect(names().sort()).toEqual(['soda item 0', 'soda item 2']);
    });

    it('sorts, with products that have no rating last', async () => {
      await open('/products?cat=soda&sort=rating&dir=desc');

      expect(names()).toEqual(['soda item 3', 'soda item 2', 'soda item 1', 'soda item 0']);
      expect(rows().map((row) => cell(row, 'rating'))).toEqual(['3.0', '2.0', '1.0', '—']);
    });

    it('sorts calories with unknown values last when ascending too', async () => {
      await open('/products?cat=soda&sort=calories&dir=asc');

      expect(rows().map((row) => cell(row, 'calories'))).toEqual(['100', '200', '—', '—']);
    });

    it('shows the page asked for, and clamps a page that does not exist', async () => {
      await open('/products?size=10&page=2');
      const secondPage = names();
      expect(secondPage).toHaveLength(10);

      TestBed.resetTestingModule();
      await open('/products?cat=soda&size=10&page=999');
      expect(rows()).toHaveLength(4);
    });

    it('copes with a hand-edited, hostile URL', async () => {
      await open(
        '/products?page=-5&sort=__proto__&cat=../../etc/passwd&minRating=zzz&size=0&brand=%00',
      );

      expect(root.querySelector('app-product-table')).toBeNull();
      expect(text('app-status-views')).toContain('No products match');
    });

    it('shows the default view for a URL with junk in every parameter', async () => {
      await open('/products?page=abc&sort=password&cat=SODA&minRating=NaN&size=7&temp=boiling');

      expect(text('app-result-count')).toBe('Showing 52 of 52 products');
      expect(rows()).toHaveLength(25);
    });
  });

  describe('what the user does', () => {
    it('clicking a sort header changes the URL, cycling ascending, descending, off', async () => {
      await open('/products?cat=soda');

      header('Rating').click();
      await settle();
      expect(queryParams()).toMatchObject({ sort: 'rating', dir: 'asc' });

      header('Rating').click();
      await settle();
      expect(queryParams()).toMatchObject({ sort: 'rating', dir: 'desc' });

      header('Rating').click();
      await settle();
      expect(queryParams()['sort']).toBeUndefined();
    });

    it('going to the next page changes the URL and the rows', async () => {
      await open('/products?size=10');
      const firstPage = names();

      root.querySelector<HTMLElement>('.mat-mdc-paginator-navigation-next')!.click();
      await settle();

      expect(queryParams()).toMatchObject({ page: '2', size: '10' });
      expect(names()).not.toEqual(firstPage);
    });

    it('ticking a brand in the summary filters the products, and the summary keeps every brand', async () => {
      await open('/products?cat=soda');
      const brandRows = () => [...root.querySelectorAll('app-brand-summary-table tr.mat-mdc-row')];
      const brands = () => brandRows().map((row) => cell(row, 'brand'));
      expect(brands()).toEqual(['Acme', '(No brand)', 'Globex']);

      brandRows()[0]!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
      await settle();

      expect(queryParams()['brand']).toBe('Acme');
      expect(names().sort()).toEqual(['soda item 0', 'soda item 2']);
      expect(brands()).toEqual(['Acme', '(No brand)', 'Globex']);
    });

    it('unticking the brand removes the filter', async () => {
      await open('/products?cat=soda&brand=Acme');
      const acme = root.querySelector<HTMLInputElement>(
        'app-brand-summary-table tr.mat-mdc-row input[type="checkbox"]',
      )!;
      expect(acme.checked).toBe(true);

      acme.click();
      await settle();

      expect(queryParams()['brand']).toBeUndefined();
      expect(names()).toHaveLength(4);
    });

    it('a favorite toggled in the table is saved and reflected everywhere that reads it', async () => {
      await open('/products?cat=soda');
      const store = TestBed.inject(FavoritesStore);
      const hearts = () => [...root.querySelectorAll<HTMLElement>('app-favorite-button button')];

      hearts()[1]!.click();
      await settle();

      expect(store.favorites()).toEqual([{ category: 'soda', id: sodaId(1) }]);
      expect(hearts().map((heart) => heart.getAttribute('aria-pressed'))).toEqual([
        'false',
        'true',
        'false',
        'false',
      ]);

      hearts()[1]!.click();
      await settle();
      expect(store.count()).toBe(0);
    });

    it('clicking a description opens that product, with its category as the hint', async () => {
      await open('/products?cat=soda&sort=rating&dir=desc');
      const first = root.querySelector<HTMLElement>('app-product-table button.open')!;

      first.click();
      await settle();

      // Sorted by rating, descending, the best soda is slot 3.
      expect(router.url).toBe(`/product/${sodaId(3)}?cat=soda`);
    });

    it('sends the category of the row that was clicked, whichever it is', async () => {
      await open('/products?size=100&sort=description&dir=asc');
      const opener = [...root.querySelectorAll<HTMLElement>('app-product-table button.open')].find(
        (button) => button.textContent === 'chips item 0',
      )!;

      opener.click();
      await settle();

      expect(router.url).toContain('?cat=chips');
    });

    it('rows already favorited on arrival show as favorites', async () => {
      localStorage.setItem(
        'grocery-catalog:favorites',
        JSON.stringify([{ category: 'soda', id: sodaId(3) }]),
      );
      await open('/products?cat=soda');

      const pressed = [...root.querySelectorAll('app-favorite-button button')].map((heart) =>
        heart.getAttribute('aria-pressed'),
      );

      expect(pressed).toEqual(['false', 'false', 'false', 'true']);
    });
  });

  describe('when nothing matches', () => {
    it('says so, offers Clear filters, and the button brings the products back', async () => {
      await open('/products?cat=soda&q=zzzzzz&sort=rating&dir=asc');
      expect(text('app-status-views')).toContain('No products match these filters.');
      expect(rows()).toHaveLength(0);

      root.querySelector<HTMLElement>('app-status-views button')!.click();
      await settle();

      expect(queryParams()).toEqual({ sort: 'rating', dir: 'asc' });
      expect(rows()).toHaveLength(25);
      expect(text('app-result-count')).toBe('Showing 52 of 52 products');
    });
  });

  describe('when a file fails to load', () => {
    it('shows each error with a Retry button when nothing could be loaded', async () => {
      respond = () => failedResponse(503);
      await open('/products?cat=soda');

      expect(text('app-status-views')).toContain("Couldn't load soda: the server answered 503.");
      expect(root.querySelector('app-product-table')).toBeNull();
    });

    it('Retry loads the products once the server recovers', async () => {
      respond = () => failedResponse(503);
      await open('/products?cat=soda');
      respond = (category) => okResponse(catalog(category));

      root.querySelector<HTMLElement>('app-status-views button')!.click();
      await settle();

      expect(rows()).toHaveLength(4);
      expect(root.querySelector('[role="alert"]')).toBeNull();
    });

    it('keeps showing what did load, with a banner for what did not', async () => {
      respond = (category) =>
        category === 'beer' ? failedResponse(500) : okResponse(catalog(category));
      await open('/products?size=100');

      expect(text('[role="alert"]')).toContain("Couldn't load beer: the server answered 500.");
      expect(text('app-result-count')).toBe(
        `Showing ${(CATEGORIES.length - 1) * PER_CATEGORY} of ${(CATEGORIES.length - 1) * PER_CATEGORY} products`,
      );
      expect(rows().length).toBeGreaterThan(0);
    });
  });
});
