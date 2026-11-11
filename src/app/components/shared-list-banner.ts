import { Component, computed, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

/**
 * The notice above a shared favorites list. It says the list is someone else's and read-only,
 * and offers to copy it into the visitor's own favorites. It is given counts, not the lists, so
 * it knows nothing about where favorites are kept.
 */
@Component({
  selector: 'app-shared-list-banner',
  imports: [MatButton, MatIcon],
  template: `
    <div class="banner" role="status">
      <mat-icon class="icon" aria-hidden="true">group</mat-icon>
      <div class="text">
        <p class="headline">{{ headline() }}</p>
        <p>
          It is read-only. Opening it has not changed your own favorites.
          @if (unavailable() > 0) {
            {{ unavailableNote() }}
          }
        </p>
      </div>
      <div class="actions">
        <button mat-button type="button" (click)="showMine.emit()">Show my favorites</button>
        <button mat-flat-button type="button" [disabled]="newCount() === 0" (click)="addAll.emit()">
          {{
            newCount() === 0 && total() > 0 ? 'All in your favorites' : 'Add all to my favorites'
          }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 16px;
      padding: 16px 20px;
      margin: 0 0 16px;
      border-radius: 12px;
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }
    .text {
      flex: 1;
      min-width: 260px;
    }
    .text p {
      margin: 0;
    }
    .headline {
      font: var(--mat-sys-title-medium);
      margin-bottom: 4px !important;
    }
    .actions {
      display: flex;
      gap: 8px;
    }
  `,
})
export class SharedListBanner {
  /** How many products in the shared list can be shown. */
  readonly total = input.required<number>();

  /** How many entries in the link point to products that could not be found. */
  readonly unavailable = input(0);

  /** How many of the shown products are not yet in the visitor's favorites. */
  readonly newCount = input.required<number>();

  /** The visitor wants every product in the shared list added to their own favorites. */
  readonly addAll = output<void>();

  /** The visitor wants to leave the shared list and see their own. */
  readonly showMine = output<void>();

  protected readonly headline = computed(() => {
    const count = this.total();
    return `You're viewing a shared list of ${count} ${count === 1 ? 'product' : 'products'}.`;
  });

  protected readonly unavailableNote = computed(() => {
    const count = this.unavailable();
    return count === 1
      ? '1 product in the link could not be found.'
      : `${count} products in the link could not be found.`;
  });
}
