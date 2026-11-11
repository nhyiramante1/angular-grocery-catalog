import { RawProduct } from '../models/product';
import { makeRawProduct } from '../testing/fixtures';
import { normalizeProduct, parseCategoryFile } from './normalize';

describe('normalizeProduct', () => {
  it('maps the fields the app displays', () => {
    const product = normalizeProduct(makeRawProduct(), 'soda');

    expect(product).toMatchObject({
      key: 'soda:0001111122222',
      id: '0001111122222',
      category: 'soda',
      description: 'Sparkling Water',
      brand: 'Fizzy',
      size: '12 fl oz',
      rating: 4.5,
      reviewCount: 20,
      caloriesPerServing: 120,
      temperature: 'ambient',
      countryOrigin: 'UNITED STATES',
      hasNutrition: true,
      thumbnailUrl: 'https://example.test/thumb.jpg',
    });
  });

  it('keys products by category and id, since one id can appear in two files', () => {
    const inBeer = normalizeProduct(makeRawProduct(), 'beer');
    const inSoda = normalizeProduct(makeRawProduct(), 'soda');

    expect(inBeer.key).not.toBe(inSoda.key);
  });

  it('removes repeated Kroger category labels', () => {
    expect(normalizeProduct(makeRawProduct(), 'soda').departments).toEqual(['Beverages', 'Water']);
  });

  it('builds lower-case search text from description and brand', () => {
    expect(normalizeProduct(makeRawProduct(), 'soda').searchText).toBe('sparkling water fizzy');
  });

  describe('rating', () => {
    it('treats a rating of 0 with no reviews as unrated', () => {
      const raw = makeRawProduct({
        ratingsAndReviews: { averageOverallRating: 0, totalReviewCount: 0 },
      });

      const product = normalizeProduct(raw, 'soda');

      expect(product.rating).toBeNull();
      expect(product.reviewCount).toBe(0);
    });

    it('keeps a real rating', () => {
      const raw = makeRawProduct({
        ratingsAndReviews: { averageOverallRating: 3, totalReviewCount: 1 },
      });

      expect(normalizeProduct(raw, 'soda').rating).toBe(3);
    });

    it('survives a missing ratings object', () => {
      const product = normalizeProduct(makeRawProduct({ ratingsAndReviews: null }), 'soda');

      expect(product.rating).toBeNull();
      expect(product.reviewCount).toBe(0);
    });
  });

  describe('calories', () => {
    it('is null, not 0, when the calorie entry has no quantity', () => {
      const raw = makeRawProduct({ nutritionInformation: [{ nutrients: [{ code: 'ENER-' }] }] });

      expect(normalizeProduct(raw, 'soda').caloriesPerServing).toBeNull();
    });

    it('is null when the nutrients list has no calorie entry', () => {
      const raw = makeRawProduct({
        nutritionInformation: [{ nutrients: [{ code: 'FAT', quantity: 5 }] }],
      });

      expect(normalizeProduct(raw, 'soda').caloriesPerServing).toBeNull();
    });

    it('is null when the nutrients list is absent', () => {
      const raw = makeRawProduct({ nutritionInformation: [{ nutrients: null }] });

      const product = normalizeProduct(raw, 'soda');

      expect(product.caloriesPerServing).toBeNull();
      expect(product.hasNutrition).toBe(true);
    });

    it('uses the first nutrition entry that has a calorie number', () => {
      const raw = makeRawProduct({
        nutritionInformation: [
          { nutrients: [{ code: 'ENER-' }] },
          { nutrients: [{ code: 'ENER-', quantity: 250 }] },
          { nutrients: [{ code: 'ENER-', quantity: 999 }] },
        ],
      });

      expect(normalizeProduct(raw, 'soda').caloriesPerServing).toBe(250);
    });

    it('keeps a genuine zero', () => {
      const raw = makeRawProduct({
        nutritionInformation: [{ nutrients: [{ code: 'ENER-', quantity: 0 }] }],
      });

      expect(normalizeProduct(raw, 'soda').caloriesPerServing).toBe(0);
    });
  });

  describe('hasNutrition', () => {
    it.each([null, undefined, []])('is false when nutritionInformation is %j', (value) => {
      const raw = makeRawProduct({ nutritionInformation: value });

      expect(normalizeProduct(raw, 'soda').hasNutrition).toBe(false);
    });
  });

  describe('brand and temperature', () => {
    it.each([null, undefined, '', '   '])('treats brand %j as missing', (brand) => {
      expect(normalizeProduct(makeRawProduct({ brand }), 'soda').brand).toBeNull();
    });

    it.each([
      ['Ambient', 'ambient'],
      ['Refrigerated', 'refrigerated'],
      ['Frozen', 'frozen'],
      [' frozen ', 'frozen'],
    ])('maps temperature %j to %j', (indicator, expected) => {
      const raw = makeRawProduct({ temperature: { indicator } });

      expect(normalizeProduct(raw, 'soda').temperature).toBe(expected);
    });

    it.each([null, undefined])('gives null for temperature %j', (temperature) => {
      expect(normalizeProduct(makeRawProduct({ temperature }), 'soda').temperature).toBeNull();
    });

    it('gives null for a temperature it does not recognize', () => {
      const raw = makeRawProduct({ temperature: { indicator: 'Lukewarm' } });

      expect(normalizeProduct(raw, 'soda').temperature).toBeNull();
    });
  });

  describe('thumbnail', () => {
    it('prefers the featured image', () => {
      const raw = makeRawProduct({
        images: [
          { featured: false, sizes: [{ size: 'thumbnail', url: 'https://example.test/side.jpg' }] },
          { featured: true, sizes: [{ size: 'thumbnail', url: 'https://example.test/front.jpg' }] },
        ],
      });

      expect(normalizeProduct(raw, 'soda').thumbnailUrl).toBe('https://example.test/front.jpg');
    });

    it('is null when there are no images or no thumbnail size', () => {
      expect(normalizeProduct(makeRawProduct({ images: [] }), 'soda').thumbnailUrl).toBeNull();
      expect(
        normalizeProduct(makeRawProduct({ images: [{ featured: true, sizes: [] }] }), 'soda')
          .thumbnailUrl,
      ).toBeNull();
    });
  });

  describe('detail image', () => {
    const sizes = (...names: string[]) => [
      {
        featured: true,
        sizes: names.map((size) => ({ size, url: `https://example.test/${size}.jpg` })),
      },
    ];

    it('prefers the large picture of the featured image', () => {
      const raw = makeRawProduct({ images: sizes('thumbnail', 'medium', 'large', 'xlarge') });

      expect(normalizeProduct(raw, 'soda').imageUrl).toBe('https://example.test/large.jpg');
    });

    it('falls back through the other sizes', () => {
      expect(
        normalizeProduct(makeRawProduct({ images: sizes('small', 'medium') }), 'soda').imageUrl,
      ).toBe('https://example.test/medium.jpg');
      expect(
        normalizeProduct(makeRawProduct({ images: sizes('thumbnail') }), 'soda').imageUrl,
      ).toBe('https://example.test/thumbnail.jpg');
    });

    it('is null when there is no image at all', () => {
      expect(normalizeProduct(makeRawProduct({ images: [] }), 'soda').imageUrl).toBeNull();
      expect(normalizeProduct(makeRawProduct({ images: null }), 'soda').imageUrl).toBeNull();
    });
  });

  describe('nutrition and ingredients', () => {
    it('keeps the nutrition labels and the ingredient list', () => {
      const raw = makeRawProduct({
        nutritionInformation: [
          {
            ingredientStatement: 'Water',
            servingSize: { quantity: 12, unitOfMeasure: { abbreviation: 'fl oz' } },
            nutrients: [{ displayName: 'Calories', quantity: 120, unitOfMeasure: { code: 'E14' } }],
          },
        ],
      });

      const product = normalizeProduct(raw, 'soda');

      expect(product.ingredients).toBe('Water');
      expect(product.nutrition).toEqual([
        {
          preparation: null,
          servingSize: '12 fl oz',
          servingsPerPackage: null,
          nutrients: [{ name: 'Calories', amount: 120, unit: 'kcal', dailyValuePercent: null }],
        },
      ]);
    });

    it('has no labels and no ingredients when the product has no nutrition info', () => {
      const product = normalizeProduct(makeRawProduct({ nutritionInformation: null }), 'soda');

      expect(product.nutrition).toEqual([]);
      expect(product.ingredients).toBeNull();
    });
  });

  it('does not throw on fields of the wrong shape', () => {
    const malformed = {
      productId: '0001',
      description: 42,
      brand: { name: 'x' },
      categories: 'not-a-list',
      items: { size: '12 oz' },
      ratingsAndReviews: 'none',
      nutritionInformation: 'none',
      images: 'none',
      temperature: 7,
    } as unknown as RawProduct;

    const product = normalizeProduct(malformed, 'soda');

    expect(product).toMatchObject({
      description: '(No description)',
      brand: null,
      departments: [],
      size: null,
      rating: null,
      caloriesPerServing: null,
      hasNutrition: false,
      thumbnailUrl: null,
      imageUrl: null,
      ingredients: null,
      nutrition: [],
      temperature: null,
    });
  });
});

describe('parseCategoryFile', () => {
  it('normalizes every product and tags it with the category', () => {
    const json = {
      data: [makeRawProduct({ productId: '1' }), makeRawProduct({ productId: '2' })],
    };

    const products = parseCategoryFile(json, 'chips');

    expect(products.map((product) => product.key)).toEqual(['chips:1', 'chips:2']);
  });

  it('skips entries that have no usable productId', () => {
    const json = { data: [makeRawProduct({ productId: '1' }), { description: 'orphan' }, null, 5] };

    expect(parseCategoryFile(json, 'soda')).toHaveLength(1);
  });

  it.each([null, undefined, 'text', 12, [], {}, { data: 'nope' }, { data: {} }])(
    'throws for a file shaped like %j',
    (json) => {
      expect(() => parseCategoryFile(json, 'soda')).toThrow(/soda data file/);
    },
  );
});
