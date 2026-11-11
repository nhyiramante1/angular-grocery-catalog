import { TestBed } from '@angular/core/testing';
import { FavoriteRef } from '../models/product';
import { FAVORITES_STORAGE_KEY, FavoritesStore } from './favorites-store';

const fav = (category: FavoriteRef['category'], id: string): FavoriteRef => ({ category, id });

const stored = (): unknown => JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) ?? 'null');

/** A store that starts from whatever is in localStorage right now, like a fresh page load. */
const freshStore = (): FavoritesStore => {
  TestBed.resetTestingModule();
  return TestBed.inject(FavoritesStore);
};

describe('FavoritesStore', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => vi.restoreAllMocks());

  it('starts empty when nothing is saved', () => {
    const store = freshStore();

    expect(store.favorites()).toEqual([]);
    expect(store.count()).toBe(0);
  });

  it('starts from the saved favorites', () => {
    localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify([fav('soda', '1'), fav('beer', '2')]),
    );

    const store = freshStore();

    expect(store.favorites()).toEqual([fav('soda', '1'), fav('beer', '2')]);
    expect(store.count()).toBe(2);
  });

  it.each(['{broken', '"text"', '{"a":1}', 'null', '[1,2,3]'])(
    'starts empty when the saved data is %s',
    (saved) => {
      localStorage.setItem(FAVORITES_STORAGE_KEY, saved);

      expect(freshStore().favorites()).toEqual([]);
    },
  );

  it('starts empty, without throwing, when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(freshStore().favorites()).toEqual([]);
  });

  describe('changing the list', () => {
    it('toggle adds a favorite, then removes it', () => {
      const store = freshStore();

      store.toggle(fav('soda', '1'));
      expect(store.isFavorite(fav('soda', '1'))).toBe(true);
      expect(store.count()).toBe(1);

      store.toggle(fav('soda', '1'));
      expect(store.isFavorite(fav('soda', '1'))).toBe(false);
      expect(store.count()).toBe(0);
    });

    it('accepts a whole product, keeping only its category and id', () => {
      const store = freshStore();
      const product = { category: 'soda' as const, id: '1', description: 'Cola', rating: 4 };

      store.toggle(product);

      expect(store.favorites()).toEqual([fav('soda', '1')]);
    });

    it('treats the same id in two categories as two favorites', () => {
      const store = freshStore();

      store.toggle(fav('beer', '1'));
      store.toggle(fav('soda', '1'));

      expect(store.count()).toBe(2);
      store.remove(fav('beer', '1'));
      expect(store.isFavorite(fav('beer', '1'))).toBe(false);
      expect(store.isFavorite(fav('soda', '1'))).toBe(true);
    });

    it('addAll merges without losing or repeating anything', () => {
      const store = freshStore();
      store.toggle(fav('soda', '1'));

      store.addAll([fav('soda', '1'), fav('beer', '2'), fav('beer', '2')]);

      expect(store.favorites()).toEqual([fav('soda', '1'), fav('beer', '2')]);
    });

    it('clear empties the list', () => {
      const store = freshStore();
      store.addAll([fav('soda', '1'), fav('beer', '2')]);

      store.clear();

      expect(store.favorites()).toEqual([]);
      expect(store.count()).toBe(0);
    });
  });

  describe('the shared signals', () => {
    it('keys follow every change', () => {
      const store = freshStore();

      store.toggle(fav('soda', '1'));
      expect(store.keys().has('soda:1')).toBe(true);

      store.remove(fav('soda', '1'));
      expect(store.keys().has('soda:1')).toBe(false);
    });

    it('does not rebuild keys when nothing changed', () => {
      const store = freshStore();
      store.toggle(fav('soda', '1'));

      expect(store.keys()).toBe(store.keys());
    });
  });

  describe('saving', () => {
    it('writes changes to localStorage', () => {
      const store = freshStore();

      store.toggle(fav('soda', '1'));
      store.toggle(fav('chips', '2'));
      TestBed.tick();

      expect(stored()).toEqual([fav('soda', '1'), fav('chips', '2')]);
    });

    it('survives a reload', () => {
      const store = freshStore();
      store.addAll([fav('soda', '1'), fav('meat', '9')]);
      TestBed.tick();

      const afterReload = freshStore();

      expect(afterReload.favorites()).toEqual([fav('soda', '1'), fav('meat', '9')]);
    });

    it('saves an empty list after clearing, so a reload stays empty', () => {
      const store = freshStore();
      store.toggle(fav('soda', '1'));
      TestBed.tick();

      store.clear();
      TestBed.tick();

      expect(freshStore().favorites()).toEqual([]);
    });

    it('keeps working when storage refuses the write', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });
      const store = freshStore();

      store.toggle(fav('soda', '1'));

      expect(() => TestBed.tick()).not.toThrow();
      expect(store.isFavorite(fav('soda', '1'))).toBe(true);
    });
  });
});
