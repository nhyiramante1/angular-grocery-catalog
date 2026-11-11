import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { QueryService } from './query-service';

@Component({ template: '' })
class Blank {}

/** Starts the router at `url`, with a products route and one other route. */
const startAt = async (url: string) => {
  TestBed.configureTestingModule({
    providers: [
      provideLocationMocks(),
      provideRouter([
        { path: 'products', component: Blank },
        { path: 'other', component: Blank },
      ]),
    ],
  });
  await RouterTestingHarness.create(url);
  return { service: TestBed.inject(QueryService), router: TestBed.inject(Router) };
};

describe('QueryService', () => {
  it('reads the query from the URL', async () => {
    const { service } = await startAt('/products?cat=soda&q=cola&page=3&brand=Acme&brand=Globex');

    expect(service.query()).toMatchObject({
      category: 'soda',
      search: 'cola',
      page: 3,
      brands: ['Acme', 'Globex'],
    });
  });

  it('gives the default query when the URL has none', async () => {
    const { service } = await startAt('/products');

    expect(service.query()).toMatchObject({ category: 'all', search: '', page: 1, sort: null });
  });

  it('falls back to defaults for a hostile URL instead of failing', async () => {
    const { service } = await startAt(
      '/products?page=-5&sort=__proto__&cat=../../etc/passwd&minRating=NaN&size=0&temp=boiling',
    );

    expect(service.query()).toMatchObject({
      page: 1,
      sort: null,
      category: 'all',
      minRating: 0,
      pageSize: 25,
      temperature: 'any',
    });
  });

  it('follows later navigations, such as Back and Forward', async () => {
    const { service, router } = await startAt('/products?cat=soda');

    await router.navigateByUrl('/products?cat=beer&sort=rating&dir=desc');

    expect(service.query()).toMatchObject({
      category: 'beer',
      sort: { key: 'rating', direction: 'desc' },
    });
  });

  it('steps back to the earlier query when the browser goes Back', async () => {
    const { service, router } = await startAt('/products?cat=soda');
    const location = TestBed.inject(Location);
    // A real app starts listening for history changes when it boots; the test harness does not.
    router.setUpLocationChangeListener();

    await service.update({ category: 'beer' });
    expect(service.query().category).toBe('beer');
    location.back();
    await vi.waitFor(() => expect(service.query().category).toBe('soda'));
  });

  describe('update', () => {
    it('writes the change into the query string and keeps the path and other values', async () => {
      const { service, router } = await startAt('/products?cat=soda');

      await service.update({ search: 'cola' });

      const tree = router.parseUrl(router.url);
      expect(router.url.startsWith('/products?')).toBe(true);
      expect(tree.queryParams).toEqual({ cat: 'soda', q: 'cola' });
    });

    it('writes several brands as repeated parameters', async () => {
      const { service, router } = await startAt('/products');

      await service.update({ brands: ['Acme', 'Kroger, Inc.'] });

      expect(router.parseUrl(router.url).queryParamMap.getAll('brand')).toEqual([
        'Acme',
        'Kroger, Inc.',
      ]);
      expect(service.query().brands).toEqual(['Acme', 'Kroger, Inc.']);
    });

    it('goes back to page 1 unless the change names a page', async () => {
      const { service, router } = await startAt('/products?page=5');

      await service.update({ sort: { key: 'brand', direction: 'asc' } });
      expect(router.parseUrl(router.url).queryParams['page']).toBeUndefined();

      await service.update({ page: 4 });
      expect(service.query().page).toBe(4);
    });

    it('leaves defaults out of the URL', async () => {
      const { service, router } = await startAt('/products?cat=soda');

      await service.update({ category: 'all' });

      expect(router.parseUrl(router.url).queryParams).toEqual({});
    });
  });

  describe('clearAllFilters', () => {
    it('clears the filters but keeps the sort order and page size', async () => {
      const { service, router } = await startAt(
        '/products?cat=soda&q=x&brand=Acme&minRating=4&sort=rating&dir=desc&size=50&page=4',
      );

      await service.clearAllFilters();

      expect(router.parseUrl(router.url).queryParams).toEqual({
        sort: 'rating',
        dir: 'desc',
        size: '50',
      });
    });
  });

  it('keeps the same query object when a navigation does not change it', async () => {
    const { service, router } = await startAt('/products?cat=soda');
    const before = service.query();

    await router.navigateByUrl('/other?cat=soda');

    expect(service.query()).toBe(before);
  });
});
