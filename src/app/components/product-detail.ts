import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { Product } from '../models/product';
import { FavoriteButton } from './favorite-button';
import { NutritionPanel } from './nutrition-panel';

/**
 * Everything about one product: picture, facts, nutrition and a favorite button. It shows the
 * product it is given and reports a favorite toggle; it never looks anything up.
 */
@Component({
  selector: 'app-product-detail',
  imports: [DecimalPipe, TitleCasePipe, MatIcon, FavoriteButton, NutritionPanel],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss',
})
export class ProductDetail {
  readonly product = input.required<Product>();

  readonly isFavorite = input.required<boolean>();

  readonly favoriteToggle = output<void>();

  /** The big picture if there is one, otherwise the table's thumbnail. */
  protected readonly pictureUrl = computed(
    () => this.product().imageUrl ?? this.product().thumbnailUrl,
  );

  /**
   * Whether the picture failed to load. This is local state, and it starts over whenever the page
   * is given a different product.
   */
  protected readonly pictureFailed = linkedSignal(() => {
    this.product();
    return false;
  });
}
