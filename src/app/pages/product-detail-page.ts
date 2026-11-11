import { Component, computed, effect, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatAnchor } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProductDetail } from '../components/product-detail';
import { StatusViews } from '../components/status-views';
import { Product } from '../models/product';
import { FavoritesStore } from '../services/favorites-store';
import { ProductDataService } from '../services/product-data-service';

/** What the page is showing in place of, or as, the product. */
type View = 'loading' | 'found' | 'notFound' | 'error';

/**
 * The container for `/product/:id`. It reads the id (and the optional `?cat=` hint) from the
 * route, asks ProductDataService to find the product, and hands the answer to the components.
 * Like ProductsPage, it is the only thing between the services and what is drawn.
 */
@Component({
  selector: 'app-product-detail-page',
  imports: [RouterLink, MatAnchor, MatIcon, ProductDetail, StatusViews],
  templateUrl: './product-detail-page.html',
  styleUrl: './product-detail-page.scss',
})
export class ProductDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(ProductDataService);
  private readonly favorites = inject(FavoritesStore);
  private readonly title = inject(Title);

  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  /** Both come from the URL, so they are untrusted; `lookup` checks them. */
  private readonly id = computed(() => this.params().get('id') ?? '');
  private readonly categoryHint = computed(() => this.queryParams().get('cat'));

  /**
   * The lookup. It runs again whenever the id or the hint changes, and a slow answer for an old
   * id can never overwrite the answer for the current one.
   */
  private readonly lookup = resource({
    params: () => ({ id: this.id(), hint: this.categoryHint() }),
    loader: ({ params }) => this.data.lookup(params.id, params.hint),
  });

  protected readonly product = computed<Product | null>(() =>
    this.lookup.hasValue() ? this.lookup.value().product : null,
  );

  protected readonly isFavorite = computed(() => {
    const product = this.product();
    return product !== null && this.favorites.keys().has(product.key);
  });

  protected readonly view = computed<View>(() => {
    if (this.lookup.isLoading()) {
      return 'loading';
    }
    if (!this.lookup.hasValue()) {
      return 'error';
    }
    const { product, complete } = this.lookup.value();
    if (product !== null) {
      return 'found';
    }
    // "Not found" is only believable if every file loaded. Otherwise the product may be in one
    // that failed, so that is an error the user can retry.
    return complete ? 'notFound' : 'error';
  });

  /** One message per category file that failed to load. */
  protected readonly failures = computed((): readonly string[] => {
    const messages = this.data.errors();
    return messages.length > 0 ? messages : ["Couldn't load the product."];
  });

  constructor() {
    effect(() => {
      const product = this.product();
      if (product !== null) {
        this.title.setTitle(`${product.description} | Grocery Catalog`);
      }
    });
  }

  protected onFavoriteToggle(product: Product): void {
    this.favorites.toggle(product);
  }

  /** Looks again. Files that failed are fetched again; files that loaded are not. */
  protected onRetry(): void {
    this.lookup.reload();
  }
}
