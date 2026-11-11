import { TestBed } from '@angular/core/testing';
import { CATEGORIES } from '../models/product';
import { categoryOf, failedResponse, makeRawProduct, okResponse } from '../testing/fixtures';
import { DATA_BASE_URL, ProductDataService } from './product-data-service';

type Handler = (category: string) => Response | Promise<Response>;

/** Replaces `fetch` for one test. `handler` decides what each category file returns. */
const stubFetch = (handler: Handler) => {
  const fetchMock = vi.fn((url: string) => Promise.resolve(handler(categoryOf(url))));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const fileWith = (...ids: string[]) => ({
  data: ids.map((productId) => makeRawProduct({ productId })),
});

/** Every category returns one product with the given id, except where `overrides` say otherwise. */
const everyCategory =
  (id: string, overrides: Record<string, Handler> = {}): Handler =>
  (category) =>
    (overrides[category] ?? (() => okResponse(fileWith(id))))(category);

describe('ProductDataService', () => {
  let service: ProductDataService;

  beforeEach(() => {
    service = TestBed.inject(ProductDataService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('starts with nothing loaded and nothing requested', () => {
    const fetchMock = stubFetch(() => okResponse(fileWith('1')));

    expect(service.allProducts()).toEqual([]);
    expect(service.isLoading()).toBe(false);
    expect(service.states()['soda'].status).toBe('idle');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe('loadCategory', () => {
    it('loads the category file and tags each product with its category', async () => {
      const fetchMock = stubFetch(() => okResponse(fileWith('1', '2')));

      await service.loadCategory('soda');

      expect(fetchMock).toHaveBeenCalledWith(`${DATA_BASE_URL}/soda.json`);
      expect(service.states()['soda'].status).toBe('loaded');
      expect(service.productsFor('soda').map((product) => product.key)).toEqual([
        'soda:1',
        'soda:2',
      ]);
    });

    it('shows the loading state while the request is in flight', async () => {
      stubFetch(() => okResponse(fileWith('1')));

      const loading = service.loadCategory('soda');

      expect(service.states()['soda'].status).toBe('loading');
      expect(service.isLoading()).toBe(true);
      await loading;
      expect(service.isLoading()).toBe(false);
    });

    it('does not fetch a category that is already loaded', async () => {
      const fetchMock = stubFetch(() => okResponse(fileWith('1')));

      await service.loadCategory('soda');
      await service.loadCategory('soda');

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('shares one request between callers who ask at the same time', async () => {
      const fetchMock = stubFetch(() => okResponse(fileWith('1')));

      await Promise.all([service.loadCategory('soda'), service.loadCategory('soda')]);

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('records an HTTP failure instead of throwing', async () => {
      stubFetch(() => failedResponse(503));

      await expect(service.loadCategory('soda')).resolves.toBeUndefined();

      expect(service.states()['soda']).toEqual({
        status: 'error',
        products: [],
        error: "Couldn't load soda: the server answered 503.",
      });
    });

    it('records a network failure', async () => {
      stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));

      await service.loadCategory('soda');

      expect(service.states()['soda'].error).toBe(
        "Couldn't load soda: could not reach the server.",
      );
    });

    it('records a response that is not JSON', async () => {
      stubFetch(
        () =>
          ({
            ok: true,
            status: 200,
            json: () => Promise.reject(new SyntaxError('x')),
          }) as unknown as Response,
      );

      await service.loadCategory('soda');

      expect(service.states()['soda'].error).toBe(
        "Couldn't load soda: the response was not valid JSON.",
      );
    });

    it('records a file that is not shaped like a product file', async () => {
      stubFetch(() => okResponse({ unexpected: true }));

      await service.loadCategory('soda');

      expect(service.states()['soda'].status).toBe('error');
      expect(service.states()['soda'].error).toContain('not in the expected format');
    });

    it('tries again when asked after a failure', async () => {
      let attempts = 0;
      const fetchMock = stubFetch(() =>
        ++attempts === 1 ? failedResponse(500) : okResponse(fileWith('1')),
      );

      await service.loadCategory('soda');
      expect(service.states()['soda'].status).toBe('error');
      await service.loadCategory('soda');

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(service.states()['soda']).toMatchObject({ status: 'loaded', error: null });
    });
  });

  describe('loadAll and the loaded products', () => {
    it('loads every category and combines the products', async () => {
      const fetchMock = stubFetch((category) => okResponse(fileWith(category.length.toString())));

      await service.loadAll();

      expect(fetchMock).toHaveBeenCalledTimes(CATEGORIES.length);
      expect(service.loadedCount()).toBe(CATEGORIES.length);
      expect(service.allProducts()).toHaveLength(CATEGORIES.length);
      expect(service.productsFor('all')).toBe(service.allProducts());
    });

    it('keeps the categories that loaded when one fails', async () => {
      stubFetch(everyCategory('1', { beer: () => failedResponse(500) }));

      await service.loadAll();

      expect(service.failedCategories()).toEqual(['beer']);
      expect(service.errors()).toEqual(["Couldn't load beer: the server answered 500."]);
      expect(service.loadedCount()).toBe(CATEGORIES.length - 1);
      expect(service.allProducts().some((product) => product.category === 'beer')).toBe(false);
      expect(service.allProducts()).toHaveLength(CATEGORIES.length - 1);
    });

    it('fills allProducts in as each category arrives', async () => {
      stubFetch(() => okResponse(fileWith('1')));

      const loading = service.loadAll();
      expect(service.allProducts()).toHaveLength(0);
      await loading;

      expect(service.allProducts()).toHaveLength(CATEGORIES.length);
    });

    it('retries only the categories that failed', async () => {
      let beerAttempts = 0;
      const fetchMock = stubFetch(
        everyCategory('1', {
          beer: () => (++beerAttempts === 1 ? failedResponse(500) : okResponse(fileWith('1'))),
        }),
      );
      await service.loadAll();
      fetchMock.mockClear();

      await service.retryFailed();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(service.failedCategories()).toEqual([]);
    });

    it('returns only that category from productsFor', async () => {
      stubFetch(() => okResponse(fileWith('1')));
      await service.loadAll();

      expect(service.productsFor('chips').map((product) => product.category)).toEqual(['chips']);
    });
  });

  describe('lookup', () => {
    it('loads only the hinted category when the hint holds the product', async () => {
      const fetchMock = stubFetch(everyCategory('777'));

      const result = await service.lookup('777', 'soda');

      expect(result.product?.key).toBe('soda:777');
      expect(result.complete).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('loads every category when there is no hint', async () => {
      const fetchMock = stubFetch(everyCategory('777'));

      const result = await service.lookup('777');

      expect(result.product).not.toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(CATEGORIES.length);
    });

    it('falls back to loading everything when the hinted category lacks the product', async () => {
      const fetchMock = stubFetch(everyCategory('777', { soda: () => okResponse(fileWith('1')) }));

      const result = await service.lookup('777', 'soda');

      expect(result.product).not.toBeNull();
      expect(result.product?.category).not.toBe('soda');
      expect(fetchMock).toHaveBeenCalledTimes(CATEGORIES.length);
    });

    it('prefers the hinted category when the id exists in several files', async () => {
      stubFetch(everyCategory('777'));

      const result = await service.lookup('777', 'meat');

      expect(result.product?.category).toBe('meat');
    });

    it('takes the first category in the usual order when there is no hint', async () => {
      stubFetch(everyCategory('777'));

      const result = await service.lookup('777');

      expect(result.product?.category).toBe(CATEGORIES[0]);
    });

    it.each(['../../etc/passwd', 'abc', '12x', '', '<script>', '9'.repeat(21)])(
      'rejects the malformed id %j without loading anything',
      async (id) => {
        const fetchMock = stubFetch(everyCategory('777'));

        await expect(service.lookup(id, 'soda')).resolves.toEqual({
          product: null,
          complete: true,
        });
        expect(fetchMock).not.toHaveBeenCalled();
      },
    );

    it.each(['../../x', 'SODA', '', 'pizza', null, undefined])(
      'treats the unusable hint %j as no hint',
      async (hint) => {
        const fetchMock = stubFetch(everyCategory('777'));

        const result = await service.lookup('777', hint);

        expect(result.product).not.toBeNull();
        expect(fetchMock).toHaveBeenCalledTimes(CATEGORIES.length);
      },
    );

    it('reports "not found" with confidence when everything loaded', async () => {
      stubFetch(everyCategory('1'));

      await expect(service.lookup('999')).resolves.toEqual({ product: null, complete: true });
    });

    it('does not claim "not found" when some categories failed to load', async () => {
      stubFetch(everyCategory('1', { beer: () => failedResponse(500) }));

      await expect(service.lookup('999')).resolves.toEqual({ product: null, complete: false });
    });

    it('still returns a product found in a category that did load', async () => {
      stubFetch(everyCategory('1', { beer: () => failedResponse(500) }));

      const result = await service.lookup('1');

      expect(result.product).not.toBeNull();
      expect(result.complete).toBe(true);
    });
  });
  describe('findFavorite and loadCategories', () => {
    it('loads only the categories asked for', async () => {
      const fetchMock = stubFetch(() => okResponse(fileWith('1')));

      await service.loadCategories(['soda', 'chips']);

      expect(fetchMock.mock.calls.map(([url]) => categoryOf(url as string)).sort()).toEqual([
        'chips',
        'soda',
      ]);
    });

    it('is undefined before the category loads, then the product or null', async () => {
      stubFetch(() => okResponse(fileWith('1')));

      expect(service.findFavorite({ category: 'soda', id: '1' })).toBeUndefined();
      await service.loadCategories(['soda']);

      expect(service.findFavorite({ category: 'soda', id: '1' })?.id).toBe('1');
      expect(service.findFavorite({ category: 'soda', id: '2' })).toBeNull();
      expect(service.findFavorite({ category: 'beer', id: '1' })).toBeUndefined();
    });

    it('stays undefined for a category that failed, so nothing is called missing', async () => {
      stubFetch(() => failedResponse(503));

      await service.loadCategories(['soda']);

      expect(service.findFavorite({ category: 'soda', id: '1' })).toBeUndefined();
    });
  });
});
