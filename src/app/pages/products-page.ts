import { Component, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BrandSummaryTable } from '../components/brand-summary-table';
import { FilterBar } from '../components/filter-bar';
import { PageChange, Pager } from '../components/pager';
import { ProductTable } from '../components/product-table';
import { ResultCount } from '../components/result-count';
import { StatusViews } from '../components/status-views';
import { brandSortValue, summarizeBrands } from '../lib/brands';
import { filterProducts } from '../lib/filter';
import { paginate } from '../lib/paginate';
import { hasActiveFilters } from '../lib/query-state';
import { productSortValue, sortRows } from '../lib/sort';
import { CATEGORIES, Product, brandLabel } from '../models/product';
import { BrandSortKey, ProductQuery, ProductSortKey, SortState } from '../models/query';
import { FavoritesStore } from '../services/favorites-store';
import { ProductDataService } from '../services/product-data-service';
import { QueryService } from '../services/query-service';

/** What the page is showing in place of, or alongside, the tables. */
type View = 'loading' | 'error' | 'empty' | 'results';

/**
 * The container for the products view. It is the only thing between the services and the
 * components below it: it reads the URL query, the loaded products and the favorites, works out
 * the rows with computed signals, passes them down as inputs, and turns the components' events
 * into service calls.
 */
@Component({
  selector: 'app-products-page',
  imports: [FilterBar, ResultCount, StatusViews, BrandSummaryTable, ProductTable, Pager],
  templateUrl: './products-page.html',
  styleUrl: './products-page.scss',
})
export class ProductsPage {
  private readonly queryService = inject(QueryService);
  private readonly data = inject(ProductDataService);
  private readonly favorites = inject(FavoritesStore);
  private readonly router = inject(Router);

  protected readonly query = this.queryService.query;
  protected readonly favoriteKeys = this.favorites.keys;

  private readonly category = computed(() => this.query().category);

  /** Everything loaded so far for the chosen category, or for all of them. */
  protected readonly scope = computed(() => this.data.productsFor(this.category()));

  /** The brands to offer in the filter: every brand in the chosen category. */
  protected readonly brandOptions = computed(() => [...new Set(this.scope().map(brandLabel))]);

  /** Products matching every filter. */
  protected readonly matching = computed(() => filterProducts(this.scope(), this.query()));

  private readonly sorted = computed(() =>
    sortRows(this.matching(), this.query().sort, productSortValue),
  );

  /** The rows for the current page. Out-of-range page numbers in the URL are clamped. */
  protected readonly page = computed(() =>
    paginate(this.sorted(), this.query().page, this.query().pageSize),
  );

  /**
   * The brand summary follows every filter except the brand filter. Otherwise ticking a brand
   * would shrink the summary to that one brand and you could not tick a second.
   */
  protected readonly brandRows = computed(() =>
    sortRows(
      summarizeBrands(filterProducts(this.scope(), { ...this.query(), brands: [] })),
      this.query().brandSort,
      brandSortValue,
    ),
  );

  protected readonly hasFilters = computed(() => hasActiveFilters(this.query()));

  /** One message per failed file that this view depends on. */
  protected readonly failures = computed((): readonly string[] => {
    const category = this.category();
    if (category === 'all') {
      return this.data.errors();
    }
    const error = this.data.states()[category].error;
    return error === null ? [] : [error];
  });

  /** True once every file this view needs has either loaded or failed. */
  protected readonly settled = computed(() => {
    const states = this.data.states();
    const category = this.category();
    const needed = category === 'all' ? CATEGORIES : [category];
    return needed.every(
      (name) => states[name].status === 'loaded' || states[name].status === 'error',
    );
  });

  protected readonly view = computed<View>(() => {
    if (!this.settled()) {
      return this.matching().length === 0 ? 'loading' : 'results';
    }
    if (this.scope().length === 0) {
      return 'error';
    }
    return this.matching().length === 0 ? 'empty' : 'results';
  });

  protected readonly loadingDetail = computed(() =>
    this.category() === 'all'
      ? `${this.data.loadedCount()} of ${CATEGORIES.length} categories loaded`
      : '',
  );

  constructor() {
    // Load whatever the URL's category needs. Files already loaded are not fetched again.
    effect(() => {
      void this.data.load(this.category());
    });
  }

  protected onQueryChange(patch: Partial<ProductQuery>): void {
    void this.queryService.update(patch);
  }

  protected onSort(sort: SortState<ProductSortKey> | null): void {
    void this.queryService.update({ sort });
  }

  protected onBrandSort(brandSort: SortState<BrandSortKey> | null): void {
    void this.queryService.update({ brandSort });
  }

  /** Ticking a brand in the summary adds it to the brand filter; unticking removes it. */
  protected onBrandToggle(brand: string): void {
    const brands = this.query().brands;
    void this.queryService.update({
      brands: brands.includes(brand) ? brands.filter((name) => name !== brand) : [...brands, brand],
    });
  }

  protected onPageChange(change: PageChange): void {
    void this.queryService.update(change);
  }

  protected onFavoriteToggle(product: Product): void {
    this.favorites.toggle(product);
  }

  /**
   * Opens a product's own page. The link carries the category so the detail page only has to
   * load that one file, because a product id alone does not say which file holds it.
   */
  protected onOpen(product: Product): void {
    void this.router.navigate(['/product', product.id], { queryParams: { cat: product.category } });
  }

  protected onClearFilters(): void {
    void this.queryService.clearAllFilters();
  }

  protected onRetry(): void {
    void this.data.retryFailed();
  }
}
