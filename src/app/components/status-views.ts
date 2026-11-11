import { Component, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressBar } from '@angular/material/progress-bar';

export type StatusKind = 'loading' | 'error' | 'empty' | 'notFound' | 'noFavorites';

/**
 * The states that stand in for content: still loading, something failed, nothing matches, the
 * thing asked for does not exist, or a favorites list with nothing in it.
 */
@Component({
  selector: 'app-status-views',
  imports: [MatButton, MatProgressBar],
  template: `
    @switch (kind()) {
      @case ('loading') {
        <div class="status" role="status">
          <mat-progress-bar mode="indeterminate" aria-label="Loading products" />
          <p>
            Loading products&hellip;
            @if (detail()) {
              <span>{{ detail() }}</span>
            }
          </p>
        </div>
      }
      @case ('error') {
        <div class="status error" role="alert">
          @for (message of messages(); track message) {
            <p>{{ message }}</p>
          }
          <button mat-flat-button type="button" (click)="retry.emit()">Retry</button>
        </div>
      }
      @case ('empty') {
        <div class="status" role="status">
          <p>No products match these filters.</p>
          @if (canClear()) {
            <button mat-flat-button type="button" (click)="clear.emit()">Clear filters</button>
          }
        </div>
      }
      @case ('notFound') {
        <div class="status" role="status">
          <p>We couldn't find that product.</p>
          <p class="hint">The link may be mistyped, or the product may no longer be listed.</p>
        </div>
      }
      @case ('noFavorites') {
        <div class="status" role="status">
          <p>{{ detail() || 'You have no favorites yet.' }}</p>
          <p class="hint">Use the heart on any product to add it here.</p>
          <button mat-flat-button type="button" (click)="browse.emit()">Browse products</button>
        </div>
      }
    }
  `,
  styles: `
    .status {
      padding: 24px;
      margin: 8px 0 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
    }
    .status p {
      margin: 0 0 12px;
    }
    .hint {
      color: var(--mat-sys-on-surface-variant);
    }
    .error {
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
  `,
})
export class StatusViews {
  readonly kind = input.required<StatusKind>();

  /** Error messages, one per failed file. */
  readonly messages = input<readonly string[]>([]);

  /**
   * Extra text: for the loading view, such as how many files have arrived; for the no-favorites
   * view, a message to use in place of the default one.
   */
  readonly detail = input('');

  /** Whether the empty view offers "Clear filters". */
  readonly canClear = input(true);

  readonly retry = output<void>();

  readonly clear = output<void>();

  /** The no-favorites view's "Browse products" button. Where that leads is the page's call. */
  readonly browse = output<void>();
}
