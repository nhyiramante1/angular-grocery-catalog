import { Component, input } from '@angular/core';
import { MatAnchor } from '@angular/material/button';
import { MatBadge } from '@angular/material/badge';
import { MatToolbar } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive } from '@angular/router';

/**
 * The top bar. It shows the count it is given and links between pages with routerLink, which is
 * declarative navigation rather than a call to a service or the router API.
 */
@Component({
  selector: 'app-nav-bar',
  imports: [MatToolbar, MatAnchor, MatBadge, RouterLink, RouterLinkActive],
  template: `
    <mat-toolbar class="bar">
      <a class="title" routerLink="/products">Grocery Catalog</a>
      <span class="spacer"></span>
      <nav aria-label="Main">
        <a mat-button routerLink="/products" routerLinkActive="active">Products</a>
        <a
          mat-button
          routerLink="/favs"
          routerLinkActive="active"
          [matBadge]="favCount()"
          [matBadgeHidden]="favCount() === 0"
          matBadgeOverlap="false"
          [attr.aria-label]="'Favorites, ' + favCount() + ' saved'"
          >Favorites</a
        >
      </nav>
    </mat-toolbar>
  `,
  styles: `
    .bar {
      background: var(--mat-sys-surface-container);
    }
    .title {
      font: var(--mat-sys-title-large);
      color: inherit;
      text-decoration: none;
    }
    .spacer {
      flex: 1;
    }
    .active {
      background: var(--mat-sys-secondary-container);
    }
  `,
})
export class NavBar {
  /** How many favorites to show in the badge. */
  readonly favCount = input.required<number>();
}
