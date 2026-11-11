import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';

/** "Showing 42 of 3,511 products". */
@Component({
  selector: 'app-result-count',
  imports: [DecimalPipe],
  template: `
    <p class="count" role="status">
      Showing <strong>{{ shown() | number }}</strong> of <strong>{{ total() | number }}</strong>
      products
      @if (loading()) {
        <span class="more">&middot; still loading more</span>
      }
    </p>
  `,
  styles: `
    .count {
      margin: 8px 0 16px;
      color: var(--mat-sys-on-surface-variant);
    }
    .more {
      font-style: italic;
    }
  `,
})
export class ResultCount {
  /** How many products match the current filters. */
  readonly shown = input.required<number>();

  /** How many products are available before filtering. */
  readonly total = input.required<number>();

  readonly loading = input(false);
}
