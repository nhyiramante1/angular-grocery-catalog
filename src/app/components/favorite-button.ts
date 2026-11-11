import { Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

/**
 * A heart that shows whether something is a favorite and reports clicks. It does not know a
 * favorites list exists: whoever places it decides what the state means and what a click does.
 */
@Component({
  selector: 'app-favorite-button',
  imports: [MatIconButton, MatIcon],
  template: `
    <button
      mat-icon-button
      type="button"
      [attr.aria-pressed]="isFavorite()"
      [attr.aria-label]="label()"
      (click)="toggle.emit()"
    >
      <mat-icon [class.filled]="isFavorite()">favorite</mat-icon>
    </button>
  `,
  styles: `
    .filled {
      font-variation-settings: 'FILL' 1;
      color: var(--mat-sys-error);
    }
  `,
})
export class FavoriteButton {
  readonly isFavorite = input.required<boolean>();

  /** What the heart is for, used in the screen-reader label: "Add Cola to favorites". */
  readonly subject = input('this product');

  readonly toggle = output<void>();

  protected readonly label = computed(() =>
    this.isFavorite()
      ? `Remove ${this.subject()} from favorites`
      : `Add ${this.subject()} to favorites`,
  );
}
