import { Clipboard } from '@angular/cdk/clipboard';
import { DOCUMENT, Location } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, UrlTree } from '@angular/router';
import { ConfirmDialog, ConfirmDialogData } from '../components/confirm-dialog';
import { PageChange, Pager } from '../components/pager';
import { ProductTable } from '../components/product-table';
import { SharedListBanner } from '../components/shared-list-banner';
import { StatusViews } from '../components/status-views';
import { categoriesOf, resolveFavorites, serializeFav } from '../lib/favorites';
import { paginate } from '../lib/paginate';
import { parseFavoritesQuery, serializeFavoritesQuery } from '../lib/query-params';
import { productSortValue, sortRows } from '../lib/sort';
import { Category, FavoriteRef, Product } from '../models/product';
import { FavoritesQuery, ProductSortKey, SortState } from '../models/query';
import { FavoritesStore } from '../services/favorites-store';
import { ProductDataService } from '../services/product-data-service';

/** What the page is showing in place of, or alongside, the table. */
type View = 'loading' | 'error' | 'empty' | 'results';

const SNACK_DURATION_MS = 4000;

/** parseFavoritesQuery always builds keys in one order, so comparing JSON is enough. */
const sameQuery = (a: FavoritesQuery, b: FavoritesQuery): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

const sameCategories = (a: readonly Category[], b: readonly Category[]): boolean =>
  a.length === b.length && a.every((category, index) => category === b[index]);

/** Just the reference, so a whole Product never ends up stored as a favorite. */
const toRef = ({ category, id }: Product): FavoriteRef => ({ category, id });

/**
 * The container for `/favs`. It shows either the visitor's own favorites (from FavoritesStore)
 * or, when the URL has `?fav=`, a shared list that is read-only. Either way it loads the category
 * files the list needs, matches the references to products, and passes rows down; the components
 * report clicks back up and only this page acts on them.
 */
@Component({
  selector: 'app-favorites-page',
  imports: [MatButton, MatIcon, ProductTable, Pager, SharedListBanner, StatusViews],
  templateUrl: './favorites-page.html',
  styleUrl: './favorites-page.scss',
})
export class FavoritesPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  private readonly favorites = inject(FavoritesStore);
  private readonly data = inject(ProductDataService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly clipboard = inject(Clipboard);

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  /** The URL state for this page, always valid: `fav`, sort and page have all been checked. */
  protected readonly query = computed(() => parseFavoritesQuery(this.params()), {
    equal: sameQuery,
  });

  protected readonly isShared = computed(() => this.query().shared !== null);

  /** The list being shown: the one from a shared link, or the visitor's own. */
  private readonly refs = computed(() => this.query().shared ?? this.favorites.favorites());

  /** The category files the list needs. Only a change in this list triggers loading. */
  private readonly neededCategories = computed(() => categoriesOf(this.refs()), {
    equal: sameCategories,
  });

  private readonly resolved = computed(() =>
    resolveFavorites(this.refs(), (ref) => this.data.findFavorite(ref)),
  );

  /** The products found so far, in the order they were saved. */
  protected readonly products = computed(() => this.resolved().products);

  protected readonly unavailableCount = computed(() => this.resolved().unavailable.length);

  private readonly sorted = computed(() =>
    sortRows(this.products(), this.query().sort, productSortValue),
  );

  /** The rows for the current page. Out-of-range page numbers in the URL are clamped. */
  protected readonly page = computed(() =>
    paginate(this.sorted(), this.query().page, this.query().pageSize),
  );

  protected readonly favoriteKeys = this.favorites.keys;

  /** How many shown products the visitor has not saved yet; "Add all" would add these. */
  protected readonly newCount = computed(
    () => this.products().filter((product) => !this.favoriteKeys().has(product.key)).length,
  );

  /** One message per failed file that this list depends on. */
  protected readonly failures = computed((): readonly string[] => {
    const states = this.data.states();
    return this.neededCategories().flatMap((category) => states[category].error ?? []);
  });

  /** True once every file the list needs has either loaded or failed. */
  private readonly settled = computed(() => {
    const states = this.data.states();
    return this.neededCategories().every(
      (category) => states[category].status === 'loaded' || states[category].status === 'error',
    );
  });

  protected readonly view = computed<View>(() => {
    if (this.refs().length === 0) {
      return 'empty';
    }
    if (this.products().length > 0) {
      return 'results';
    }
    if (!this.settled()) {
      return 'loading';
    }
    return this.failures().length > 0 ? 'error' : 'empty';
  });

  protected readonly emptyMessage = computed(() =>
    this.isShared()
      ? 'This shared link does not contain any products that could be found.'
      : 'You have no favorites yet.',
  );

  protected readonly countLabel = computed(() => {
    const count = this.products().length;
    if (this.isShared()) {
      return `${count} ${count === 1 ? 'product' : 'products'}`;
    }
    const noun = count === 1 ? 'favorite' : 'favorites';
    const missing = this.unavailableCount();
    return missing === 0
      ? `${count} ${noun}`
      : `${count} ${noun} (${missing} saved ${missing === 1 ? 'one' : 'ones'} could not be found)`;
  });

  constructor() {
    // Load the files the list needs. Files already loaded are not fetched again.
    effect(() => {
      void this.data.loadCategories(this.neededCategories());
    });
  }

  protected onSort(sort: SortState<ProductSortKey> | null): void {
    void this.navigate({ ...this.query(), sort, page: 1 });
  }

  protected onPageChange({ page, pageSize }: PageChange): void {
    void this.navigate({ ...this.query(), page, pageSize });
  }

  protected onRemove(product: Product): void {
    this.favorites.remove(product);
  }

  /** In a shared list the hearts show and change the visitor's own favorites, not the list. */
  protected onFavoriteToggle(product: Product): void {
    this.favorites.toggle(product);
  }

  protected onOpen(product: Product): void {
    void this.router.navigate(['/product', product.id], { queryParams: { cat: product.category } });
  }

  /** Merges the shared list into the visitor's own: nothing they had is lost or repeated. */
  protected onAddAll(): void {
    const added = this.newCount();
    this.favorites.addAll(this.products().map(toRef));
    this.snackBar.open(
      `Added ${added} ${added === 1 ? 'product' : 'products'} to your favorites.`,
      undefined,
      { duration: SNACK_DURATION_MS },
    );
  }

  protected onShowMine(): void {
    void this.router.navigate(['/favs']);
  }

  protected onBrowse(): void {
    void this.router.navigate(['/products']);
  }

  protected onRetry(): void {
    void this.data.retryFailed();
  }

  /** Asks first, because clearing cannot be undone. */
  protected onClearAll(): void {
    const count = this.favorites.count();
    const data: ConfirmDialogData = {
      title: 'Clear all favorites?',
      message: `This removes ${count === 1 ? 'your 1 favorite' : `all ${count} favorites`}. It cannot be undone.`,
      confirmLabel: 'Clear all',
    };
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed === true) {
          this.favorites.clear();
        }
      });
  }

  /** Copies a link to the list being shown. If copying fails, offers to open the link instead. */
  protected async onCopyLink(): Promise<void> {
    try {
      await this.copyText(this.shareLink());
      this.snackBar.open('Link copied. Anyone with it can see this list.', undefined, {
        duration: SNACK_DURATION_MS,
      });
    } catch {
      this.snackBar
        .open("Couldn't copy the link.", 'Open it', { duration: SNACK_DURATION_MS * 2 })
        .onAction()
        .subscribe(() => void this.router.navigateByUrl(this.shareUrlTree()));
    }
  }

  private shareUrlTree(): UrlTree {
    return this.router.createUrlTree(['/favs'], {
      queryParams: { fav: serializeFav(this.refs()) },
    });
  }

  /** The full address of the shared list, such as `http://host/favs?fav=soda:123,456`. */
  private shareLink(): string {
    const path = this.location.prepareExternalUrl(this.router.serializeUrl(this.shareUrlTree()));
    return new URL(path, this.document.baseURI).href;
  }

  /**
   * The Clipboard API returns a promise that rejects when the page may not write to the
   * clipboard (for example over plain http from another computer). The CDK's older copy method
   * is the fallback; if that fails too, the returned promise rejects.
   */
  private copyText(text: string): Promise<void> {
    const fallback = (): Promise<void> =>
      this.clipboard.copy(text) ? Promise.resolve() : Promise.reject(new Error('Copy failed'));
    const api = this.document.defaultView?.navigator.clipboard;
    return api ? api.writeText(text).catch(fallback) : fallback();
  }

  /** Writes the page's query into the URL, keeping the path. */
  private navigate(query: FavoritesQuery): Promise<boolean> {
    return this.router.navigate([], {
      relativeTo: this.route,
      queryParams: serializeFavoritesQuery(query),
    });
  }
}
