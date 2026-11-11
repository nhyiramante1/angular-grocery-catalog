import { Product, RawProduct } from '../models/product';

let counter = 0;

/**
 * A normalized product with sensible defaults. Override only what a test cares about; `key` and
 * `searchText` follow the final id, category, description and brand unless overridden themselves.
 */
export const makeProduct = (overrides: Partial<Product> = {}): Product => {
  counter += 1;
  const product: Product = {
    key: '',
    id: String(counter).padStart(13, '0'),
    category: 'soda',
    description: `Test product ${counter}`,
    brand: 'Acme',
    departments: [],
    size: '12 oz',
    rating: 4,
    reviewCount: 10,
    caloriesPerServing: 100,
    temperature: 'ambient',
    countryOrigin: 'UNITED STATES',
    hasNutrition: true,
    thumbnailUrl: null,
    imageUrl: null,
    ingredients: null,
    nutrition: [],
    searchText: '',
    ...overrides,
  };

  return {
    ...product,
    key: overrides.key ?? `${product.category}:${product.id}`,
    searchText:
      overrides.searchText ?? `${product.description} ${product.brand ?? ''}`.toLowerCase(),
  };
};

/** A `fetch` response that succeeds with the given JSON body. */
export const okResponse = (body: unknown): Response =>
  ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as unknown as Response;

/** A `fetch` response for a failed request, such as a 503. */
export const failedResponse = (status: number): Response =>
  ({
    ok: false,
    status,
    json: () => Promise.reject(new Error('no body')),
  }) as unknown as Response;

/** The category name in a data URL such as `.../data/soda.json`. */
export const categoryOf = (url: string): string => /\/([^/]+)\.json$/.exec(url)?.[1] ?? '';

/** A raw product shaped like the instructor's JSON, with every optional field filled in. */
export const makeRawProduct = (overrides: Partial<RawProduct> = {}): RawProduct => ({
  productId: '0001111122222',
  description: 'Sparkling Water',
  brand: 'Fizzy',
  categories: ['Beverages', 'Beverages', 'Water'],
  countryOrigin: 'UNITED STATES',
  temperature: { indicator: 'Ambient' },
  items: [{ size: '12 fl oz' }],
  ratingsAndReviews: { averageOverallRating: 4.5, totalReviewCount: 20 },
  nutritionInformation: [{ nutrients: [{ code: 'ENER-', quantity: 120 }] }],
  images: [
    {
      featured: true,
      sizes: [
        { size: 'large', url: 'https://example.test/large.jpg' },
        { size: 'thumbnail', url: 'https://example.test/thumb.jpg' },
      ],
    },
  ],
  ...overrides,
});
