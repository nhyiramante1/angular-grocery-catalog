import {
  DEFAULT_PAGE_SIZE,
  FavoritesQuery,
  ProductQuery,
  createDefaultQuery,
} from '../models/query';
import {
  parseFavoritesQuery,
  parseQuery,
  serializeFavoritesQuery,
  serializeQuery,
} from './query-params';

const read = (search: string): ProductQuery => parseQuery(new URLSearchParams(search));

const toSearchParams = (record: Record<string, string | string[]>): URLSearchParams => {
  const params = new URLSearchParams();
  Object.entries(record).forEach(([key, value]) =>
    ([] as string[]).concat(value).forEach((item) => params.append(key, item)),
  );
  return params;
};

describe('parseQuery', () => {
  it('gives the default query for an empty URL', () => {
    expect(read('')).toEqual(createDefaultQuery());
  });

  it('reads every supported parameter', () => {
    const query = read(
      'cat=soda&q=cola&brand=Acme&brand=Globex&minRating=4&temp=frozen&nutrition=1' +
        '&sort=rating&dir=desc&bsort=count&bdir=asc&page=3&size=50',
    );

    expect(query).toEqual({
      category: 'soda',
      search: 'cola',
      brands: ['Acme', 'Globex'],
      minRating: 4,
      temperature: 'frozen',
      hasNutrition: true,
      sort: { key: 'rating', direction: 'desc' },
      brandSort: { key: 'count', direction: 'asc' },
      page: 3,
      pageSize: 50,
    });
  });

  it('trims the search text', () => {
    expect(read('q=%20%20cola%20').search).toBe('cola');
  });

  it('defaults the sort direction to ascending', () => {
    expect(read('sort=brand').sort).toEqual({ key: 'brand', direction: 'asc' });
  });

  describe('hand-edited and hostile URLs', () => {
    it.each([
      ['a negative page', 'page=-5'],
      ['a non-numeric page', 'page=abc'],
      ['a page in exponent form', 'page=1e9'],
      ['a decimal page', 'page=2.5'],
      ['an enormous page', 'page=99999999999999999999'],
      ['an empty page', 'page='],
      ['page zero', 'page=0'],
    ])('falls back to page 1 for %s', (_label, search) => {
      expect(read(search).page).toBe(1);
    });

    it('caps a very large page number', () => {
      expect(read('page=999999999').page).toBe(100_000);
    });

    it.each(['size=0', 'size=7', 'size=-1', 'size=1000000', 'size=abc'])(
      'falls back to the default page size for %s',
      (search) => {
        expect(read(search).pageSize).toBe(DEFAULT_PAGE_SIZE);
      },
    );

    it.each(['minRating=NaN', 'minRating=9', 'minRating=-1', 'minRating=4.567', 'minRating=abc'])(
      'treats %s as "any rating"',
      (search) => {
        expect(read(search).minRating).toBe(0);
      },
    );

    it.each(['sort=__proto__', 'sort=constructor', 'sort=toString', 'sort=password', 'sort='])(
      'ignores the unknown sort column in %s',
      (search) => {
        expect(read(`${search}&dir=desc`).sort).toBeNull();
      },
    );

    it('treats an unknown direction as ascending', () => {
      expect(read('sort=brand&dir=sideways').sort?.direction).toBe('asc');
    });

    it.each(['cat=../../etc/passwd', 'cat=__proto__', 'cat=SODA', 'cat=', 'cat=soda,beer'])(
      'treats the unknown category in %s as "all"',
      (search) => {
        expect(read(search).category).toBe('all');
      },
    );

    it.each(['temp=boiling', 'temp=AMBIENT', 'temp='])(
      'treats %s as "any" temperature',
      (search) => {
        expect(read(search).temperature).toBe('any');
      },
    );

    it.each(['nutrition=true', 'nutrition=yes', 'nutrition=0', 'nutrition='])(
      'does not turn on the nutrition filter for %s',
      (search) => {
        expect(read(search).hasNutrition).toBe(false);
      },
    );

    it('limits the length of the search text', () => {
      expect(read(`q=${'x'.repeat(10_000)}`).search).toHaveLength(100);
    });

    it('keeps markup in the search text as plain text', () => {
      expect(read('q=%3Cscript%3Ealert(1)%3C%2Fscript%3E').search).toBe(
        '<script>alert(1)</script>',
      );
    });

    it('survives malformed percent-encoding', () => {
      expect(() => read('q=%E0%A4%A&brand=%&cat=%zz')).not.toThrow();
    });

    it('limits how many brands it accepts and removes duplicates', () => {
      const manyBrands = Array.from({ length: 1000 }, (_, i) => `brand=b${i % 200}`).join('&');

      const { brands } = read(manyBrands);

      expect(brands).toHaveLength(25);
      expect(new Set(brands).size).toBe(25);
    });

    it('ignores empty brand values', () => {
      expect(read('brand=&brand=%20&brand=Acme').brands).toEqual(['Acme']);
    });

    it('keeps only the first value when a single-value parameter is repeated', () => {
      expect(read('cat=soda&cat=beer').category).toBe('soda');
    });
  });
});

describe('serializeQuery', () => {
  it('leaves out everything that matches the defaults', () => {
    expect(serializeQuery(createDefaultQuery())).toEqual({});
  });

  it('writes brands as a repeated parameter', () => {
    const query = { ...createDefaultQuery(), brands: ['Acme', 'Kroger, Inc.'] };

    expect(toSearchParams(serializeQuery(query)).getAll('brand')).toEqual(['Acme', 'Kroger, Inc.']);
  });

  it('gives back the same query when parsed again', () => {
    const query: ProductQuery = {
      category: 'chips',
      search: 'salt & vinegar',
      brands: ['Lay’s', 'Brand, With Comma', '(No brand)'],
      minRating: 3.5,
      temperature: 'ambient',
      hasNutrition: true,
      sort: { key: 'calories', direction: 'desc' },
      brandSort: { key: 'averageRating', direction: 'asc' },
      page: 4,
      pageSize: 10,
    };

    const roundTripped = parseQuery(toSearchParams(serializeQuery(query)));

    expect(roundTripped).toEqual(query);
  });
});

describe('parseFavoritesQuery', () => {
  const readFavs = (search: string): FavoritesQuery =>
    parseFavoritesQuery(new URLSearchParams(search));

  it('shows the visitor their own list when there is no fav parameter', () => {
    expect(readFavs('')).toEqual({
      shared: null,
      sort: null,
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it('reads a shared list, its sort and its page', () => {
    expect(readFavs('fav=soda:1,2;chips:3&sort=rating&dir=desc&page=2&size=10')).toEqual({
      shared: [
        { category: 'soda', id: '1' },
        { category: 'soda', id: '2' },
        { category: 'chips', id: '3' },
      ],
      sort: { key: 'rating', direction: 'desc' },
      page: 2,
      pageSize: 10,
    });
  });

  it('treats an empty fav parameter as a shared list with nothing in it', () => {
    expect(readFavs('fav=').shared).toEqual([]);
  });

  it.each([
    ['junk in every parameter', 'fav=%00&sort=__proto__&dir=x&page=-1&size=99999'],
    ['prototype names as categories', 'fav=constructor:1;__proto__:2'],
    ['markup as an id', 'fav=soda:<script>alert(1)</script>'],
    ['extra colons and odd numbers', 'fav=soda:1:2:3&page=1e9&size=abc'],
    ['a very long list', `fav=${'soda:1,'.repeat(5000)}`],
  ])('falls back to safe values for %s', (_label, search) => {
    const query = readFavs(search);

    expect(query.sort).toBeNull();
    expect(query.page).toBeGreaterThanOrEqual(1);
    expect([10, 25, 50, 100]).toContain(query.pageSize);
    expect(Array.isArray(query.shared)).toBe(true);
    query.shared!.forEach(({ id }) => expect(id).toMatch(/^\d+$/));
  });
});

describe('serializeFavoritesQuery', () => {
  it('leaves out every default', () => {
    expect(
      serializeFavoritesQuery({ shared: null, sort: null, page: 1, pageSize: DEFAULT_PAGE_SIZE }),
    ).toEqual({});
  });

  it('round-trips through parseFavoritesQuery', () => {
    const query: FavoritesQuery = {
      shared: [
        { category: 'beer', id: '7' },
        { category: 'soda', id: '8' },
      ],
      sort: { key: 'calories', direction: 'asc' },
      page: 3,
      pageSize: 50,
    };

    expect(parseFavoritesQuery(new URLSearchParams(serializeFavoritesQuery(query)))).toEqual(query);
  });
});
