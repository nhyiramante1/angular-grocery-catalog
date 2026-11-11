import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { CATEGORIES, RawProduct } from '../models/product';
import { FavoritesStore } from '../services/favorites-store';
import { categoryOf, failedResponse, makeRawProduct, okResponse } from '../testing/fixtures';
import { ProductDetailPage } from './product-detail-page';

/** Written like the real thing: the same id can sit in more than one file. */
const COLA_ID = '0004900002469';

const cola = (description = 'Diet Cola'): RawProduct =>
  makeRawProduct({
    productId: COLA_ID,
    description,
    brand: 'Fizzco',
    nutritionInformation: [
      {
        ingredientStatement: 'Carbonated Water, Caramel Color.',
        servingSize: { quantity: 12, unitOfMeasure: { abbreviation: 'fl oz' } },
        nutrients: [
          {
            displayName: 'Sodium',
            quantity: 60,
            unitOfMeasure: { code: 'MGM' },
            percentDailyIntake: 3,
          },
          { displayName: 'Calories', quantity: 0, unitOfMeasure: { code: 'E14' } },
        ],
      },
    ],
  });

type Files = Partial<Record<string, RawProduct[]>>;

describe('ProductDetailPage', () => {
  let respond: (category: string) => Response | Promise<Response>;
  let fetchMock: ReturnType<typeof vi.fn>;
  let harness: RouterTestingHarness;
  let root: HTMLElement;

  const serve = (files: Files) => {
    respond = (category) => okResponse({ data: files[category] ?? [] });
  };

  beforeEach(() => {
    localStorage.clear();
    serve({
      soda: [cola(), makeRawProduct({ productId: '0004900002470', description: 'Plain Soda' })],
    });
    fetchMock = vi.fn((url: string) => Promise.resolve(respond(categoryOf(url))));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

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
        provideRouter([{ path: 'product/:id', component: ProductDetailPage }]),
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, ProductDetailPage);
    root = harness.routeNativeElement as HTMLElement;
    await settle();
  };

  const text = (selector: string) =>
    (root.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const heading = () => text('h1');
  const fetchedCategories = () => fetchMock.mock.calls.map(([url]) => categoryOf(url as string));
  const heart = () => root.querySelector<HTMLElement>('app-favorite-button button')!;

  describe('finding the product', () => {
    it('loads only the hinted category and shows the product', async () => {
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(fetchedCategories()).toEqual(['soda']);
      expect(heading()).toBe('Diet Cola');
      expect(text('.brand')).toBe('Fizzco');
    });

    it('sets the page title to the product', async () => {
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(document.title).toBe('Diet Cola | Grocery Catalog');
    });

    it('loads every category when there is no hint, and still finds it', async () => {
      await open(`/product/${COLA_ID}`);

      expect(fetchedCategories().sort()).toEqual([...CATEGORIES].sort());
      expect(heading()).toBe('Diet Cola');
    });

    it('falls back to every category when the hint is wrong', async () => {
      await open(`/product/${COLA_ID}?cat=beer`);

      expect(fetchedCategories()[0]).toBe('beer');
      expect(fetchedCategories()).toHaveLength(CATEGORIES.length);
      expect(heading()).toBe('Diet Cola');
    });

    it('ignores a hint that is not a category, rather than fetching it', async () => {
      await open(`/product/${COLA_ID}?cat=../../etc/passwd`);

      expect(
        fetchedCategories().every((name) => (CATEGORIES as readonly string[]).includes(name)),
      ).toBe(true);
      expect(heading()).toBe('Diet Cola');
    });

    describe('when the same id is in two files', () => {
      beforeEach(() => serve({ beer: [cola('Cola in Beer')], soda: [cola('Cola in Soda')] }));

      it.each([
        ['soda', 'Cola in Soda'],
        ['beer', 'Cola in Beer'],
      ])('the hinted category wins: ?cat=%s', async (category, expected) => {
        await open(`/product/${COLA_ID}?cat=${category}`);

        expect(heading()).toBe(expected);
      });

      it('with no hint, the first category in the usual order wins', async () => {
        await open(`/product/${COLA_ID}`);

        expect(heading()).toBe('Cola in Beer');
      });
    });
  });

  describe('what the URL controls', () => {
    it.each([
      'abc',
      '12ab',
      '..%2F..%2Fetc%2Fpasswd',
      '%3Cscript%3Ealert(1)%3C%2Fscript%3E',
      '1'.repeat(30),
    ])('says "not found" for the id %j without fetching anything', async (id) => {
      await open(`/product/${id}?cat=soda`);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(text('app-status-views')).toContain("We couldn't find that product.");
      expect(root.querySelector('app-product-detail')).toBeNull();
    });

    it('says "not found" for a well-formed id that no file has, after checking every file', async () => {
      await open('/product/9999999999999');

      expect(fetchedCategories()).toHaveLength(CATEGORIES.length);
      expect(text('app-status-views')).toContain("We couldn't find that product.");
    });

    it('looks up the new product when the id in the URL changes', async () => {
      await open(`/product/${COLA_ID}?cat=soda`);
      expect(heading()).toBe('Diet Cola');

      await harness.navigateByUrl('/product/0004900002470?cat=soda');
      await settle();

      expect(heading()).toBe('Plain Soda');
      expect(fetchedCategories()).toEqual(['soda']);
    });

    it('is the page the real routes show for /product/:id, not the redirect to products', async () => {
      TestBed.configureTestingModule({
        providers: [provideLocationMocks(), provideRouter(routes)],
      });
      harness = await RouterTestingHarness.create();

      const page = await harness.navigateByUrl(`/product/${COLA_ID}?cat=soda`);

      expect(page).toBeInstanceOf(ProductDetailPage);
    });
  });

  describe('loading and failing', () => {
    it('shows a loading view until the answer arrives', async () => {
      respond = () => new Promise<Response>(() => undefined);
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(text('app-status-views')).toContain('Loading products');
      expect(root.querySelector('app-product-detail')).toBeNull();
    });

    it('shows the error with a Retry button when the file cannot be loaded', async () => {
      respond = () => failedResponse(503);
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(text('app-status-views')).toContain("Couldn't load soda: the server answered 503.");
      expect(text('app-status-views')).not.toContain("couldn't find");
    });

    it('Retry finds the product once the server recovers', async () => {
      respond = () => failedResponse(503);
      await open(`/product/${COLA_ID}?cat=soda`);
      serve({ soda: [cola()] });

      root.querySelector<HTMLElement>('app-status-views button')!.click();
      await settle();

      expect(heading()).toBe('Diet Cola');
      expect(root.querySelector('[role="alert"]')).toBeNull();
    });

    it('shows the product even if some other file failed', async () => {
      respond = (category) =>
        category === 'beer'
          ? failedResponse(500)
          : okResponse({ data: category === 'soda' ? [cola()] : [] });
      await open(`/product/${COLA_ID}`);

      expect(heading()).toBe('Diet Cola');
    });

    it('does not say "not found" when the file that might hold it failed', async () => {
      respond = (category) =>
        category === 'beer' ? failedResponse(500) : okResponse({ data: [] });
      await open(`/product/${COLA_ID}`);

      expect(text('app-status-views')).toContain("Couldn't load beer: the server answered 500.");
      expect(text('app-status-views')).not.toContain("couldn't find");
    });
  });

  describe('what the user does', () => {
    it('shows the nutrition, in label order, with a dash where a value is missing', async () => {
      await open(`/product/${COLA_ID}?cat=soda`);

      const rows = [...root.querySelectorAll('app-nutrition-panel tbody tr')].map((row) =>
        [...row.children].map((cell) => (cell.textContent ?? '').replace(/\s+/g, ' ').trim()),
      );

      expect(rows).toEqual([
        ['Calories', '0 kcal', '—'],
        ['Sodium', '60 mg', '3%'],
      ]);
      expect(text('app-nutrition-panel')).toContain('Carbonated Water, Caramel Color.');
    });

    it('says so when the product has no nutrition information', async () => {
      serve({ soda: [makeRawProduct({ productId: COLA_ID, nutritionInformation: null })] });
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(text('app-nutrition-panel')).toContain('No nutrition information is available');
    });

    it('a favorite toggled here is saved in the shared store', async () => {
      await open(`/product/${COLA_ID}?cat=soda`);
      const store = TestBed.inject(FavoritesStore);

      heart().click();
      await settle();

      expect(store.favorites()).toEqual([{ category: 'soda', id: COLA_ID }]);
      expect(heart().getAttribute('aria-pressed')).toBe('true');

      heart().click();
      await settle();
      expect(store.count()).toBe(0);
      expect(heart().getAttribute('aria-pressed')).toBe('false');
    });

    it('shows a product that is already a favorite as one', async () => {
      localStorage.setItem(
        'grocery-catalog:favorites',
        JSON.stringify([{ category: 'soda', id: COLA_ID }]),
      );
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(heart().getAttribute('aria-pressed')).toBe('true');
    });

    it('a favorite in another category with the same id does not count', async () => {
      localStorage.setItem(
        'grocery-catalog:favorites',
        JSON.stringify([{ category: 'beer', id: COLA_ID }]),
      );
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(heart().getAttribute('aria-pressed')).toBe('false');
    });

    it('has a way back to the products', async () => {
      await open(`/product/${COLA_ID}?cat=soda`);

      expect(root.querySelector('a.back')?.getAttribute('href')).toBe('/products');
    });
  });
});
