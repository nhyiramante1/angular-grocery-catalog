import { FavoriteRef } from '../models/product';
import {
  categoriesOf,
  mergeFavorites,
  resolveFavorites,
  parseFav,
  removeFavorite,
  parseStoredFavorites,
  serializeFav,
  serializeStoredFavorites,
  toggleFavorite,
} from './favorites';

const fav = (category: FavoriteRef['category'], id: string): FavoriteRef => ({ category, id });

describe('parseFav', () => {
  it('returns null when the parameter is absent', () => {
    expect(parseFav(null)).toBeNull();
  });

  it('reads the format from the assignment', () => {
    expect(parseFav('soda:0001,0002;chips:0003')).toEqual([
      fav('soda', '0001'),
      fav('soda', '0002'),
      fav('chips', '0003'),
    ]);
  });

  it('returns an empty list, not null, for a present but empty parameter', () => {
    expect(parseFav('')).toEqual([]);
  });

  it('accepts the same category in two groups and removes duplicates', () => {
    expect(parseFav('soda:1;soda:2,1;beer:1')).toEqual([
      fav('soda', '1'),
      fav('soda', '2'),
      fav('beer', '1'),
    ]);
  });

  describe('hand-edited and hostile values', () => {
    it.each([
      ['an unknown category', 'pizza:1'],
      ['a prototype-polluting category', '__proto__:1;constructor:2'],
      ['a category in capitals', 'SODA:1'],
      ['a missing category', ':1'],
      ['a missing id list', 'soda'],
      ['a stray colon', 'soda:1:2'],
      ['non-numeric ids', 'soda:abc,1x,-3,1.5'],
      ['an over-long id', `soda:${'9'.repeat(21)}`],
      ['only separators', ';;,,::'],
      ['markup', '<script>alert(1)</script>'],
    ])('returns nothing usable for %s', (_label, raw) => {
      expect(parseFav(raw)).toEqual([]);
    });

    it('drops bad entries without rejecting the good ones', () => {
      expect(parseFav('soda:1,abc,2;pizza:9;chips:3;chips:')).toEqual([
        fav('soda', '1'),
        fav('soda', '2'),
        fav('chips', '3'),
      ]);
    });

    it('limits how many favorites it accepts', () => {
      const ids = Array.from({ length: 1500 }, (_, i) => String(i + 1)).join(',');

      expect(parseFav(`soda:${ids}`)).toHaveLength(1000);
    });

    it('rejects an enormous value outright', () => {
      expect(parseFav(`soda:${'1,'.repeat(20_000)}`)).toEqual([]);
    });
  });
});

describe('serializeFav', () => {
  it('groups ids by category', () => {
    const refs = [fav('soda', '1'), fav('chips', '3'), fav('soda', '2')];

    expect(serializeFav(refs)).toBe('soda:1,2;chips:3');
  });

  it('gives an empty string for no favorites', () => {
    expect(serializeFav([])).toBe('');
  });

  it('gives back the same favorites when parsed again', () => {
    const refs = [fav('soda', '1'), fav('soda', '2'), fav('beer', '1')];

    expect(parseFav(serializeFav(refs))).toEqual(refs);
  });
});

describe('stored favorites', () => {
  it('round-trips through JSON', () => {
    const refs = [fav('soda', '1'), fav('beer', '1')];

    expect(parseStoredFavorites(serializeStoredFavorites(refs))).toEqual(refs);
  });

  it('gives an empty list when nothing is stored', () => {
    expect(parseStoredFavorites(null)).toEqual([]);
  });

  it.each([
    ['broken JSON', '{not json'],
    ['a string', '"soda:1"'],
    ['a number', '42'],
    ['an object', '{"category":"soda","id":"1"}'],
    ['null', 'null'],
  ])('gives an empty list for %s', (_label, json) => {
    expect(parseStoredFavorites(json)).toEqual([]);
  });

  it('keeps valid entries and drops the rest', () => {
    const json = JSON.stringify([
      { category: 'soda', id: '1' },
      { category: 'pizza', id: '2' },
      { category: 'soda', id: 'abc' },
      { category: 'soda' },
      null,
      7,
      'soda:1',
      { category: 'beer', id: '3', extra: 'ignored' },
    ]);

    expect(parseStoredFavorites(json)).toEqual([fav('soda', '1'), fav('beer', '3')]);
  });

  it('removes duplicates', () => {
    const json = JSON.stringify([fav('soda', '1'), fav('soda', '1')]);

    expect(parseStoredFavorites(json)).toEqual([fav('soda', '1')]);
  });
});

describe('mergeFavorites', () => {
  it('adds new favorites after the existing ones', () => {
    const merged = mergeFavorites([fav('soda', '1')], [fav('beer', '2'), fav('chips', '3')]);

    expect(merged).toEqual([fav('soda', '1'), fav('beer', '2'), fav('chips', '3')]);
  });

  it('does not duplicate or reorder favorites already present', () => {
    const merged = mergeFavorites(
      [fav('soda', '1'), fav('beer', '2')],
      [fav('beer', '2'), fav('soda', '1')],
    );

    expect(merged).toEqual([fav('soda', '1'), fav('beer', '2')]);
  });

  it('treats the same id in two categories as two favorites', () => {
    expect(mergeFavorites([fav('beer', '1')], [fav('soda', '1')])).toHaveLength(2);
  });
});

describe('removeFavorite', () => {
  it('removes only the matching favorite', () => {
    const list = [fav('soda', '1'), fav('beer', '1'), fav('soda', '2')];

    expect(removeFavorite(list, fav('soda', '1'))).toEqual([fav('beer', '1'), fav('soda', '2')]);
  });

  it('leaves the list alone when the favorite is not there', () => {
    expect(removeFavorite([fav('soda', '1')], fav('soda', '9'))).toEqual([fav('soda', '1')]);
  });

  it('does not modify the list it was given', () => {
    const list = [fav('soda', '1')];

    removeFavorite(list, fav('soda', '1'));

    expect(list).toEqual([fav('soda', '1')]);
  });
});

describe('toggleFavorite', () => {
  it('adds a favorite that is not in the list', () => {
    expect(toggleFavorite([fav('soda', '1')], fav('beer', '2'))).toEqual([
      fav('soda', '1'),
      fav('beer', '2'),
    ]);
  });

  it('removes a favorite that is in the list', () => {
    expect(toggleFavorite([fav('soda', '1'), fav('beer', '2')], fav('soda', '1'))).toEqual([
      fav('beer', '2'),
    ]);
  });

  it('only removes the favorite in the matching category', () => {
    const list = [fav('beer', '1'), fav('soda', '1')];

    expect(toggleFavorite(list, fav('soda', '1'))).toEqual([fav('beer', '1')]);
  });

  it('does not modify the list it was given', () => {
    const list = [fav('soda', '1')];

    toggleFavorite(list, fav('soda', '1'));

    expect(list).toEqual([fav('soda', '1')]);
  });
});

describe('categoriesOf', () => {
  it('lists each category once, in the order it first appears', () => {
    const list = [fav('soda', '1'), fav('beer', '2'), fav('soda', '3'), fav('chips', '4')];

    expect(categoriesOf(list)).toEqual(['soda', 'beer', 'chips']);
  });

  it('is empty for an empty list', () => {
    expect(categoriesOf([])).toEqual([]);
  });
});

describe('resolveFavorites', () => {
  /** Stands in for the data service: a product name, null for "not in the file", or undefined. */
  const lookup: Record<string, string | null | undefined> = {
    'soda:1': 'Cola',
    'soda:2': null,
    'beer:3': undefined,
    'chips:4': 'Crisps',
  };
  const find = ({ category, id }: FavoriteRef) => lookup[`${category}:${id}`];

  it('keeps found products in list order', () => {
    const { products } = resolveFavorites(
      [fav('chips', '4'), fav('soda', '1'), fav('beer', '3')],
      find,
    );

    expect(products).toEqual(['Crisps', 'Cola']);
  });

  it('reports favorites whose file loaded without them as unavailable', () => {
    const { unavailable } = resolveFavorites([fav('soda', '1'), fav('soda', '2')], find);

    expect(unavailable).toEqual([fav('soda', '2')]);
  });

  it('leaves out favorites whose file has not loaded, without calling them unavailable', () => {
    const resolved = resolveFavorites([fav('beer', '3')], find);

    expect(resolved).toEqual({ products: [], unavailable: [] });
  });
});
