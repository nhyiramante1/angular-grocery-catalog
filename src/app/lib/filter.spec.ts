import { NO_BRAND } from '../models/product';
import { ProductQuery, createDefaultQuery } from '../models/query';
import { makeProduct } from '../testing/fixtures';
import { filterProducts } from './filter';

const queryWith = (changes: Partial<ProductQuery>): ProductQuery => ({
  ...createDefaultQuery(),
  ...changes,
});

describe('filterProducts', () => {
  it('returns everything for the default query', () => {
    const products = [makeProduct(), makeProduct(), makeProduct()];

    expect(filterProducts(products, createDefaultQuery())).toEqual(products);
  });

  it('does not modify the list it was given', () => {
    const products = [makeProduct({ category: 'soda' }), makeProduct({ category: 'beer' })];
    const snapshot = [...products];

    filterProducts(products, queryWith({ category: 'beer' }));

    expect(products).toEqual(snapshot);
  });

  it('filters by category', () => {
    const soda = makeProduct({ category: 'soda' });
    const beer = makeProduct({ category: 'beer' });

    expect(filterProducts([soda, beer], queryWith({ category: 'beer' }))).toEqual([beer]);
  });

  describe('search', () => {
    const cola = makeProduct({ description: 'Classic Cola', brand: 'Fizzco' });
    const tea = makeProduct({ description: 'Sweet Tea', brand: 'Brewhouse' });
    const noBrand = makeProduct({ description: 'Mystery Cola', brand: null });

    it('matches the description, ignoring case', () => {
      expect(filterProducts([cola, tea], queryWith({ search: 'CLASSIC' }))).toEqual([cola]);
    });

    it('matches the brand', () => {
      expect(filterProducts([cola, tea], queryWith({ search: 'brewhouse' }))).toEqual([tea]);
    });

    it('requires every word to match, in any order', () => {
      expect(filterProducts([cola, tea, noBrand], queryWith({ search: 'cola fizzco' }))).toEqual([
        cola,
      ]);
    });

    it('ignores extra whitespace', () => {
      expect(filterProducts([cola, tea], queryWith({ search: '  sweet   tea ' }))).toEqual([tea]);
    });

    it('treats regex characters as plain text', () => {
      expect(filterProducts([cola], queryWith({ search: '.*(' }))).toEqual([]);
    });
  });

  describe('brands', () => {
    const acme = makeProduct({ brand: 'Acme' });
    const globex = makeProduct({ brand: 'Globex' });
    const unbranded = makeProduct({ brand: null });

    it('keeps products from any of the selected brands', () => {
      const query = queryWith({ brands: ['Acme', 'Globex'] });

      expect(filterProducts([acme, globex, unbranded], query)).toEqual([acme, globex]);
    });

    it('can select products that have no brand', () => {
      expect(filterProducts([acme, unbranded], queryWith({ brands: [NO_BRAND] }))).toEqual([
        unbranded,
      ]);
    });
  });

  describe('minimum rating', () => {
    const high = makeProduct({ rating: 4.8 });
    const low = makeProduct({ rating: 2 });
    const unrated = makeProduct({ rating: null });

    it('keeps products at or above the minimum', () => {
      expect(filterProducts([high, low], queryWith({ minRating: 4.8 }))).toEqual([high]);
    });

    it('leaves out unrated products once a minimum is set', () => {
      expect(filterProducts([high, unrated], queryWith({ minRating: 1 }))).toEqual([high]);
    });

    it('keeps unrated products when no minimum is set', () => {
      expect(filterProducts([high, unrated], queryWith({ minRating: 0 }))).toEqual([high, unrated]);
    });
  });

  it('filters by temperature', () => {
    const frozen = makeProduct({ temperature: 'frozen' });
    const ambient = makeProduct({ temperature: 'ambient' });
    const unknown = makeProduct({ temperature: null });

    const result = filterProducts([frozen, ambient, unknown], queryWith({ temperature: 'frozen' }));

    expect(result).toEqual([frozen]);
  });

  it('filters to products that have nutrition info', () => {
    const withInfo = makeProduct({ hasNutrition: true });
    const without = makeProduct({ hasNutrition: false });

    expect(filterProducts([withInfo, without], queryWith({ hasNutrition: true }))).toEqual([
      withInfo,
    ]);
  });

  it('combines every filter', () => {
    const match = makeProduct({
      category: 'soda',
      description: 'Diet Cola',
      brand: 'Fizzco',
      rating: 4.5,
      temperature: 'refrigerated',
      hasNutrition: true,
    });
    const wrongBrand = makeProduct({ ...match, id: 'x1', brand: 'Other' });
    const wrongTemp = makeProduct({ ...match, id: 'x2', temperature: 'ambient' });

    const query = queryWith({
      category: 'soda',
      search: 'cola',
      brands: ['Fizzco'],
      minRating: 4,
      temperature: 'refrigerated',
      hasNutrition: true,
    });

    expect(filterProducts([wrongBrand, match, wrongTemp], query)).toEqual([match]);
  });
});
