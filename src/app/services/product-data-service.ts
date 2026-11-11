import { Injectable, computed, signal } from '@angular/core';
import { parseCategoryFile } from '../lib/normalize';
import {
  CATEGORIES,
  Category,
  FavoriteRef,
  Product,
  isCategory,
  isProductId,
  productKey,
} from '../models/product';

/** Where the instructor hosts the 13 category files. */
export const DATA_BASE_URL = 'https://grocery-browser-vtn2.web.app/data';

export type LoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

/** Where one category's file is in its life: not asked for, in flight, done, or failed. */
export interface CategoryState {
  status: LoadStatus;
  products: readonly Product[];
  /** A message fit to show the user. Null unless the status is "error". */
  error: string | null;
}

/**
 * The answer to "which product has this id?". `complete` is false when the product was not
 * found but some category files failed to load, so "not found" cannot be trusted yet.
 */
export interface ProductLookup {
  product: Product | null;
  complete: boolean;
}

type States = Readonly<Record<Category, CategoryState>>;

const idleState = (): CategoryState => ({ status: 'idle', products: [], error: null });

/** Written out in full so the compiler flags it if a category is ever added without a state here. */
const initialStates = (): States => ({
  beer: idleState(),
  bread: idleState(),
  chips: idleState(),
  chocolate: idleState(),
  cookies: idleState(),
  fruit: idleState(),
  meat: idleState(),
  medication: idleState(),
  seasonings: idleState(),
  soda: idleState(),
  soup: idleState(),
  vegetables: idleState(),
  vitamins: idleState(),
});

/** Turns whatever fetch, JSON parsing or the file check threw into a sentence for the user. */
const describeFailure = (category: Category, error: unknown): string => {
  const reason =
    error instanceof TypeError
      ? 'could not reach the server'
      : error instanceof SyntaxError
        ? 'the response was not valid JSON'
        : error instanceof Error
          ? error.message
          : 'something went wrong';
  return `Couldn't load ${category}: ${reason}.`;
};

/**
 * Server state: the product files, loaded one category at a time when first needed and kept for
 * the rest of the session. Only page-level components should call it.
 */
@Injectable({ providedIn: 'root' })
export class ProductDataService {
  private readonly stateByCategory = signal<States>(initialStates());

  /** Requests currently in flight, so two callers asking for one category share a single fetch. */
  private readonly inFlight = new Map<Category, Promise<void>>();

  readonly states = this.stateByCategory.asReadonly();

  /** Every product loaded so far. Grows as category files arrive. */
  readonly allProducts = computed<readonly Product[]>(() =>
    CATEGORIES.flatMap((category) => this.stateByCategory()[category].products),
  );

  /** Every loaded product by `category:id`, built once per file arrival rather than per lookup. */
  private readonly byKey = computed(
    () => new Map(this.allProducts().map((product) => [product.key, product])),
  );

  readonly isLoading = computed(() =>
    CATEGORIES.some((category) => this.stateByCategory()[category].status === 'loading'),
  );

  readonly loadedCount = computed(
    () =>
      CATEGORIES.filter((category) => this.stateByCategory()[category].status === 'loaded').length,
  );

  readonly failedCategories = computed(() =>
    CATEGORIES.filter((category) => this.stateByCategory()[category].status === 'error'),
  );

  /** One message per failed category, ready to show in an error banner. */
  readonly errors = computed(() =>
    this.failedCategories().flatMap((category) => this.stateByCategory()[category].error ?? []),
  );

  /** The products loaded so far for one category, or for all of them. */
  productsFor(selection: Category | 'all'): readonly Product[] {
    return selection === 'all' ? this.allProducts() : this.stateByCategory()[selection].products;
  }

  /**
   * Loads one category if it has not been loaded yet. Resolves once the attempt is over, and
   * never rejects: a failure shows up in the category's state instead. Calling it again for a
   * failed category tries again.
   */
  loadCategory(category: Category): Promise<void> {
    if (this.stateByCategory()[category].status === 'loaded') {
      return Promise.resolve();
    }
    const pending = this.inFlight.get(category);
    if (pending !== undefined) {
      return pending;
    }
    const request = this.fetchCategory(category).finally(() => this.inFlight.delete(category));
    this.inFlight.set(category, request);
    return request;
  }

  /** Loads all 13 categories at once. Resolves when every one has finished or failed. */
  async loadAll(): Promise<void> {
    await Promise.all(CATEGORIES.map((category) => this.loadCategory(category)));
  }

  load(selection: Category | 'all'): Promise<void> {
    return selection === 'all' ? this.loadAll() : this.loadCategory(selection);
  }

  /** Loads several categories at once, such as the ones a favorites list needs. */
  async loadCategories(categories: readonly Category[]): Promise<void> {
    await Promise.all(categories.map((category) => this.loadCategory(category)));
  }

  /**
   * The product a favorite points to: undefined while its category has not loaded (or failed),
   * null when the category loaded and does not contain it. Reads the state signal, so a
   * computed that calls it updates when files arrive.
   */
  findFavorite({ category, id }: FavoriteRef): Product | null | undefined {
    if (this.stateByCategory()[category].status !== 'loaded') {
      return undefined;
    }
    return this.byKey().get(productKey(category, id)) ?? null;
  }

  /** Tries again for every category that failed. */
  async retryFailed(): Promise<void> {
    await Promise.all(this.failedCategories().map((category) => this.loadCategory(category)));
  }

  /**
   * Finds a product by id for the detail page. The id alone does not say which file holds it,
   * so an optional category hint from the URL (`?cat=soda`) is tried first and loads only that
   * file. Without a usable hint, or if the hint does not hold the product, every category is
   * loaded and searched. Where the same id exists in several files the hinted category wins,
   * then the first in the usual category order.
   *
   * Both arguments come from the URL, so a malformed id is rejected without loading anything.
   */
  async lookup(id: string, categoryHint?: string | null): Promise<ProductLookup> {
    if (!isProductId(id)) {
      return { product: null, complete: true };
    }

    if (isCategory(categoryHint)) {
      await this.loadCategory(categoryHint);
      const hinted = this.findInCategory(categoryHint, id);
      if (hinted !== undefined) {
        return { product: hinted, complete: true };
      }
    }

    await this.loadAll();
    const product =
      CATEGORIES.map((category) => this.findInCategory(category, id)).find(
        (candidate) => candidate !== undefined,
      ) ?? null;
    return { product, complete: product !== null || this.failedCategories().length === 0 };
  }

  private findInCategory(category: Category, id: string): Product | undefined {
    return this.stateByCategory()[category].products.find((product) => product.id === id);
  }

  private patch(category: Category, changes: Partial<CategoryState>): void {
    this.stateByCategory.update((states) => ({
      ...states,
      [category]: { ...states[category], ...changes },
    }));
  }

  private async fetchCategory(category: Category): Promise<void> {
    this.patch(category, { status: 'loading', error: null });
    try {
      const response = await fetch(`${DATA_BASE_URL}/${category}.json`);
      if (!response.ok) {
        throw new Error(`the server answered ${response.status}`);
      }
      const products = parseCategoryFile(await response.json(), category);
      this.patch(category, { status: 'loaded', products, error: null });
    } catch (error) {
      this.patch(category, {
        status: 'error',
        products: [],
        error: describeFailure(category, error),
      });
    }
  }
}
