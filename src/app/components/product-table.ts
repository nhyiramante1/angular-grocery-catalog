import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatSort, MatSortHeader, Sort } from '@angular/material/sort';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatRow,
  MatRowDef,
  MatTable,
} from '@angular/material/table';
import { Product } from '../models/product';
import { PRODUCT_SORT_KEYS, ProductSortKey, SortState } from '../models/query';
import { FavoriteButton } from './favorite-button';

/**
 * The product rows. It shows what it is given and reports what the user does: a sort click, a
 * favorite toggle, a remove or opening a product. It renders its own cells, so the favorite button
 * sits one level below it and the set of favorite keys only has to travel one hop.
 *
 * The products page and the favorites page both use it. On the favorites page `removable` swaps
 * the heart for a remove button, because every row there is already a favorite.
 */
@Component({
  selector: 'app-product-table',
  imports: [
    DecimalPipe,
    TitleCasePipe,
    MatTable,
    MatSort,
    MatSortHeader,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderCellDef,
    MatCell,
    MatCellDef,
    MatHeaderRow,
    MatHeaderRowDef,
    MatRow,
    MatRowDef,
    FavoriteButton,
    MatIconButton,
    MatIcon,
  ],
  templateUrl: './product-table.html',
  styleUrl: './product-table.scss',
})
export class ProductTable {
  readonly rows = input.required<readonly Product[]>();

  /** The active sort, or null for none. */
  readonly sort = input<SortState<ProductSortKey> | null>(null);

  /** Keys (`category:id`) of the products that are favorites. */
  readonly favoriteKeys = input<ReadonlySet<string>>(new Set());

  /** Show a remove button on each row instead of the favorite heart. */
  readonly removable = input(false);

  readonly sortChange = output<SortState<ProductSortKey> | null>();

  readonly favoriteToggle = output<Product>();

  /** The user asked to take this row off the list. Only reported when `removable` is set. */
  readonly remove = output<Product>();

  /** The user chose to see a product's details. The page decides where that leads. */
  readonly open = output<Product>();

  protected readonly columns = computed(() => [
    this.removable() ? 'remove' : 'favorite',
    'thumbnail',
    'description',
    'brand',
    'category',
    'size',
    'rating',
    'reviewCount',
    'calories',
  ]);

  /** Rows are identified by category and id: the same id can appear in two categories. */
  protected readonly trackByKey = (_index: number, product: Product): string => product.key;

  protected onSort(event: Sort): void {
    const key = PRODUCT_SORT_KEYS.find((candidate) => candidate === event.active);
    this.sortChange.emit(key && event.direction ? { key, direction: event.direction } : null);
  }
}
