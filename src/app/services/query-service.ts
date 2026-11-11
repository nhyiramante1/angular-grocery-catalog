import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { parseQuery, serializeQuery } from '../lib/query-params';
import { applyQueryPatch, clearFilters } from '../lib/query-state';
import { ProductQuery } from '../models/query';

/** Two queries are the same if every field matches; parseQuery always builds keys in one order. */
const sameQuery = (a: ProductQuery, b: ProductQuery): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * URL state: the products view (category, search, filters, sort, page), kept in the query string.
 * The URL is the only copy. Reading gives a signal that follows it, writing means navigating, so
 * Back, Forward, reloads and shared links all behave. Only page-level components should call it.
 */
@Injectable({ providedIn: 'root' })
export class QueryService {
  private readonly router = inject(Router);

  /** The root route's query params, which the router updates before any page is created. */
  private readonly route = inject(ActivatedRoute);

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  /**
   * The current query, always valid: whatever is in the URL has been through parseQuery. The
   * `equal` option means readers are only notified when the parsed result actually differs, not
   * on every navigation.
   */
  readonly query = computed(() => parseQuery(this.params()), { equal: sameQuery });

  /** Applies a change and navigates. Any change goes back to page 1 unless it names a page. */
  update(patch: Partial<ProductQuery>): Promise<boolean> {
    return this.navigateTo(applyQueryPatch(this.query(), patch));
  }

  /** Resets every filter, keeping the sort order and the page size. */
  clearAllFilters(): Promise<boolean> {
    return this.navigateTo(clearFilters(this.query()));
  }

  /** Replaces the query string and keeps the rest of the URL (the path) as it is. */
  private navigateTo(query: ProductQuery): Promise<boolean> {
    const url = this.router.parseUrl(this.router.url);
    url.queryParams = serializeQuery(query);
    return this.router.navigateByUrl(url);
  }
}
