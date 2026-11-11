import { TitleCasePipe } from '@angular/common';
import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { debounceTime, filter, map } from 'rxjs';
import { CATEGORIES, TEMPERATURES } from '../models/product';
import { ProductQuery } from '../models/query';

/** How long the search box waits after the last keystroke before it changes the URL. */
const SEARCH_DELAY_MS = 300;

/**
 * The search box and the filters. It shows the query it is given and reports changes as a
 * partial query; it never touches the URL itself.
 */
@Component({
  selector: 'app-filter-bar',
  imports: [
    TitleCasePipe,
    MatButton,
    MatFormField,
    MatLabel,
    MatInput,
    MatSelect,
    MatOption,
    MatSlideToggle,
  ],
  templateUrl: './filter-bar.html',
  styleUrl: './filter-bar.scss',
})
export class FilterBar {
  readonly query = input.required<ProductQuery>();

  /** Brand names to offer in the brand filter. */
  readonly brandOptions = input<readonly string[]>([]);

  /** Whether "Clear filters" has anything to clear. */
  readonly hasActiveFilters = input(false);

  readonly queryChange = output<Partial<ProductQuery>>();

  readonly clear = output<void>();

  protected readonly categories = CATEGORIES;
  protected readonly temperatures = TEMPERATURES;
  protected readonly ratingChoices = [0, 3, 3.5, 4, 4.5];

  /**
   * The search text as typed. This is local state: it must not change the URL on every
   * keystroke. It resets to the URL's value whenever that changes (Back, "Clear filters").
   */
  protected readonly searchText = linkedSignal(() => this.query().search);

  /** The brand list, plus any selected brands that are no longer in it, so they stay visible. */
  protected readonly brandChoices = computed(() =>
    [...new Set([...this.query().brands, ...this.brandOptions()])].sort((a, b) =>
      a.localeCompare(b),
    ),
  );

  constructor() {
    toObservable(this.searchText)
      .pipe(
        debounceTime(SEARCH_DELAY_MS),
        map((text) => text.trim()),
        filter((text) => text !== this.query().search),
        takeUntilDestroyed(),
      )
      .subscribe((search) => this.queryChange.emit({ search }));
  }

  protected onSearchInput(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }
}
