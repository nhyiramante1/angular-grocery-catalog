import { provideLocationMocks } from '@angular/common/testing';
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FavoriteRef, RawProduct } from '../models/product';
import { FAVORITES_STORAGE_KEY, FavoritesStore } from '../services/favorites-store';
import { categoryOf, failedResponse, makeRawProduct, okResponse } from '../testing/fixtures';
import { FavoritesPage } from './favorites-page';

const product = (productId: string, description: string, rating: number): RawProduct =>
  makeRawProduct({
    productId,
    description,
    ratingsAndReviews: { averageOverallRating: rating, totalReviewCount: 5 },
  });

/** Two soda products and one chips product. Every other file is empty. */
const FILES: Partial<Record<string, RawProduct[]>> = {
  soda: [product('101', 'Cola', 4), product('102', 'Lemonade', 2)],
  chips: [product('201', 'Crisps', 5)],
};

const ref = (category: FavoriteRef['category'], id: string): FavoriteRef => ({ category, id });

const saveFavorites = (refs: FavoriteRef[]) =>
  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(refs));

const savedFavorites = (): unknown => JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY)!);

/** Stand-ins for the other pages, so these tests only check where the favorites page sends you. */
@Component({ template: 'products' })
class ProductsStub {}

@Component({ template: 'detail' })
class DetailStub {}

describe('FavoritesPage', () => {
  let respond: (category: string) => Response | Promise<Response>;
  let fetchMock: ReturnType<typeof vi.fn>;
  let harness: RouterTestingHarness;
  let root: HTMLElement;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    respond = (category) => okResponse({ data: FILES[category] ?? [] });
    fetchMock = vi.fn((url: string) => Promise.resolve(respond(categoryOf(url))));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  /** Lets requests finish and the page (and any dialog or snack bar) redraw. */
  const settle = async () => {
    for (let round = 0; round < 6; round++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      harness.detectChanges();
      TestBed.inject(ApplicationRef).tick();
    }
  };

  const open = async (url: string) => {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          { path: 'favs', component: FavoritesPage },
          { path: 'products', component: ProductsStub },
          { path: 'product/:id', component: DetailStub },
        ]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
    await harness.navigateByUrl(url, FavoritesPage);
    root = harness.routeNativeElement as HTMLElement;
    await settle();
  };

  const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();
  const text = (selector: string) => clean(root.querySelector(selector)?.textContent);
  const rows = () => [...root.querySelectorAll('app-product-table tr.mat-mdc-row')];
  const names = () =>
    rows().map((row) => clean(row.querySelector('.mat-column-description')?.textContent));
  const button = (label: string, within: ParentNode = root) =>
    [...within.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
      clean(candidate.textContent).includes(label),
    );
  const header = (label: string) =>
    [...root.querySelectorAll<HTMLElement>('app-product-table th')].find((th) =>
      clean(th.textContent).includes(label),
    )!;
  const fetchedCategories = () => fetchMock.mock.calls.map(([url]) => categoryOf(url as string));
  const queryParams = () => router.parseUrl(router.url).queryParams;
  const snackText = () => clean(document.querySelector('.mat-mdc-snack-bar-label')?.textContent);

  describe("the visitor's own favorites", () => {
    it('lists them in the order they were saved, loading only the files they need', async () => {
      saveFavorites([ref('chips', '201'), ref('soda', '101')]);
      await open('/favs');

      expect(fetchedCategories().sort()).toEqual(['chips', 'soda']);
      expect(names()).toEqual(['Crisps', 'Cola']);
      expect(text('.count')).toBe('2 favorites');
      expect(text('h1')).toBe('Favorites');
      expect(root.querySelector('app-shared-list-banner')).toBeNull();
    });

    it('shows the empty state, and Browse products goes to the products page', async () => {
      await open('/favs');

      expect(text('app-status-views')).toContain('You have no favorites yet.');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(button('Copy link')!.disabled).toBe(true);
      expect(button('Clear all')!.disabled).toBe(true);

      button('Browse products')!.click();
      await settle();

      expect(router.url).toBe('/products');
    });

    it('removes a favorite from the table, the store and localStorage', async () => {
      saveFavorites([ref('soda', '101'), ref('soda', '102')]);
      await open('/favs');

      rows()[0]!.querySelector<HTMLElement>('.mat-column-remove button')!.click();
      await settle();

      expect(names()).toEqual(['Lemonade']);
      expect(TestBed.inject(FavoritesStore).count()).toBe(1);
      expect(savedFavorites()).toEqual([ref('soda', '102')]);
    });

    it('updates at once when a favorite is added somewhere else', async () => {
      saveFavorites([ref('soda', '101')]);
      await open('/favs');

      TestBed.inject(FavoritesStore).toggle(ref('soda', '102'));
      await settle();

      expect(names()).toEqual(['Cola', 'Lemonade']);
    });

    it('sorts by clicking a header, keeping the sort in the URL', async () => {
      saveFavorites([ref('soda', '102'), ref('chips', '201'), ref('soda', '101')]);
      await open('/favs');

      header('Rating').click();
      await settle();

      expect(queryParams()).toMatchObject({ sort: 'rating', dir: 'asc' });
      expect(names()).toEqual(['Lemonade', 'Cola', 'Crisps']);
    });

    it('shows the sort and page named in the URL', async () => {
      saveFavorites([ref('soda', '102'), ref('chips', '201'), ref('soda', '101')]);
      await open('/favs?sort=rating&dir=desc&size=10&page=99');

      expect(names()).toEqual(['Crisps', 'Cola', 'Lemonade']);
    });

    it('opens a product with its category in the link', async () => {
      saveFavorites([ref('soda', '101')]);
      await open('/favs');

      rows()[0]!.querySelector<HTMLElement>('button.open')!.click();
      await settle();

      expect(router.url).toBe('/product/101?cat=soda');
    });

    it('says when a saved favorite is no longer in its file, and keeps it saved', async () => {
      saveFavorites([ref('soda', '101'), ref('soda', '999')]);
      await open('/favs');

      expect(names()).toEqual(['Cola']);
      expect(text('.count')).toBe('1 favorite (1 saved one could not be found)');
      expect(TestBed.inject(FavoritesStore).count()).toBe(2);
    });
  });

  describe('Clear all', () => {
    beforeEach(() => saveFavorites([ref('soda', '101'), ref('soda', '102')]));

    const dialog = () => document.querySelector<HTMLElement>('mat-dialog-container');

    it('asks first, and Cancel keeps every favorite', async () => {
      await open('/favs');

      button('Clear all')!.click();
      await settle();
      expect(clean(dialog()?.textContent)).toContain('This removes all 2 favorites.');

      button('Cancel', dialog()!)!.click();
      await settle();

      expect(TestBed.inject(FavoritesStore).count()).toBe(2);
      expect(names()).toEqual(['Cola', 'Lemonade']);
    });

    it('clears everything once confirmed', async () => {
      await open('/favs');

      button('Clear all')!.click();
      await settle();
      button('Clear all', dialog()!)!.click();
      await settle();

      expect(TestBed.inject(FavoritesStore).count()).toBe(0);
      expect(savedFavorites()).toEqual([]);
      expect(text('app-status-views')).toContain('You have no favorites yet.');
    });
  });

  describe('a shared list', () => {
    it('shows the list read-only under a banner, without touching the visitor’s favorites', async () => {
      saveFavorites([ref('chips', '201')]);
      await open('/favs?fav=soda:101,102');

      expect(text('h1')).toBe('Shared favorites');
      expect(text('app-shared-list-banner')).toContain('shared list of 2 products');
      expect(names()).toEqual(['Cola', 'Lemonade']);
      expect(root.querySelector('.mat-column-remove')).toBeNull();
      expect(button('Clear all')).toBeUndefined();
      expect(savedFavorites()).toEqual([ref('chips', '201')]);
    });

    it("shows hearts that reflect the visitor's own favorites", async () => {
      saveFavorites([ref('soda', '102')]);
      await open('/favs?fav=soda:101,102');

      const pressed = rows().map((row) =>
        row.querySelector('app-favorite-button button')!.getAttribute('aria-pressed'),
      );
      expect(pressed).toEqual(['false', 'true']);
    });

    it('merges into the visitor’s favorites with Add all, keeping what they had', async () => {
      saveFavorites([ref('chips', '201'), ref('soda', '102')]);
      await open('/favs?fav=soda:101,102');

      button('Add all to my favorites')!.click();
      await settle();

      expect(savedFavorites()).toEqual([
        ref('chips', '201'),
        ref('soda', '102'),
        ref('soda', '101'),
      ]);
      expect(snackText()).toBe('Added 1 product to your favorites.');
      expect(button('All in your favorites')!.disabled).toBe(true);
    });

    it('does not add products from the link that could not be found', async () => {
      await open('/favs?fav=soda:101,999');

      expect(text('app-shared-list-banner')).toContain('1 product in the link could not be found.');

      button('Add all to my favorites')!.click();
      await settle();

      expect(savedFavorites()).toEqual([ref('soda', '101')]);
    });

    it('goes back to the visitor’s own list with Show my favorites', async () => {
      await open('/favs?fav=soda:101');

      button('Show my favorites')!.click();
      await settle();

      expect(router.url).toBe('/favs');
      expect(root.querySelector('app-shared-list-banner')).toBeNull();
    });

    it.each([
      ['an empty parameter', '/favs?fav='],
      ['unknown categories and junk', '/favs?fav=evil:1;__proto__:2;soda:%3Cscript%3E;;;'],
      ['junk everywhere', '/favs?fav=%00&sort=__proto__&dir=x&page=-1&size=99999'],
    ])('copes with %s', async (_label, url) => {
      saveFavorites([ref('soda', '101')]);
      await open(url);

      expect(text('app-shared-list-banner')).toContain('shared list of 0 products');
      expect(text('app-status-views')).toContain('does not contain any products');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(savedFavorites()).toEqual([ref('soda', '101')]);
    });
  });

  describe('Copy link', () => {
    const stubClipboard = (writeText: (text: string) => Promise<void>) => {
      const spy = vi.fn(writeText);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: spy },
        configurable: true,
      });
      return spy;
    };

    const realExecCommand = document.execCommand;

    afterEach(() => {
      Reflect.deleteProperty(navigator, 'clipboard');
      document.execCommand = realExecCommand;
    });

    it('copies a link to the visitor’s list and says so', async () => {
      const writeText = stubClipboard(() => Promise.resolve());
      saveFavorites([ref('soda', '101'), ref('chips', '201'), ref('soda', '102')]);
      await open('/favs?sort=rating&dir=asc');

      button('Copy link')!.click();
      await settle();

      expect(writeText).toHaveBeenCalledWith(
        expect.stringMatching(/^https?:\/\/[^/]+\/favs\?fav=soda:101,102;chips:201$/),
      );
      expect(snackText()).toBe('Link copied. Anyone with it can see this list.');
    });

    it('says so when copying fails', async () => {
      stubClipboard(() => Promise.reject(new Error('Not allowed')));
      document.execCommand = vi.fn(() => false);
      saveFavorites([ref('soda', '101')]);
      await open('/favs');

      button('Copy link')!.click();
      await settle();

      expect(snackText()).toContain("Couldn't copy the link.");
      expect(button('Open it', document)).toBeDefined();
    });
  });

  describe('loading and errors', () => {
    it('shows the loading view until the files arrive', async () => {
      respond = () => new Promise<Response>(() => undefined);
      saveFavorites([ref('soda', '101')]);
      await open('/favs');

      expect(text('app-status-views')).toContain('Loading products');
    });

    it('shows an error with Retry when a file fails, and recovers', async () => {
      respond = () => failedResponse(503);
      saveFavorites([ref('soda', '101')]);
      await open('/favs');

      expect(text('app-status-views')).toContain("Couldn't load soda");
      expect(rows()).toHaveLength(0);

      respond = (category) => okResponse({ data: FILES[category] ?? [] });
      button('Retry')!.click();
      await settle();

      expect(names()).toEqual(['Cola']);
    });
  });
});
