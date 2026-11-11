import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { MatCheckbox } from '@angular/material/checkbox';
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
import { BrandSummaryRow } from '../lib/brands';
import { BRAND_SORT_KEYS, BrandSortKey, SortState } from '../models/query';

/**
 * The second table: one row per brand. Ticking a brand reports it; the page decides that this
 * means "filter the products to this brand".
 */
@Component({
  selector: 'app-brand-summary-table',
  imports: [
    DecimalPipe,
    MatCheckbox,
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
  ],
  template: `
    <h2 class="heading">
      Brands <span class="count">({{ rows().length | number }})</span>
    </h2>
    <div class="scroll">
      <table
        mat-table
        matSort
        [dataSource]="rows()"
        [trackBy]="trackByBrand"
        [matSortActive]="sort()?.key ?? ''"
        [matSortDirection]="sort()?.direction ?? ''"
        (matSortChange)="onSort($event)"
      >
        <ng-container matColumnDef="brand">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Brand</th>
          <td mat-cell *matCellDef="let row">
            <mat-checkbox
              [checked]="selectedBrands().has(row.brand)"
              (change)="brandToggle.emit(row.brand)"
              >{{ row.brand }}</mat-checkbox
            >
          </td>
        </ng-container>

        <ng-container matColumnDef="count">
          <th mat-header-cell *matHeaderCellDef mat-sort-header class="numeric">Products</th>
          <td mat-cell *matCellDef="let row" class="numeric">{{ row.count | number }}</td>
        </ng-container>

        <ng-container matColumnDef="averageRating">
          <th mat-header-cell *matHeaderCellDef mat-sort-header class="numeric">Avg rating</th>
          <td mat-cell *matCellDef="let row" class="numeric">
            {{ row.averageRating === null ? '—' : (row.averageRating | number: '1.1-1') }}
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns; sticky: true"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
    </div>
  `,
  styles: `
    .heading {
      margin: 0 0 8px;
      font: var(--mat-sys-title-medium);
    }
    .count {
      color: var(--mat-sys-on-surface-variant);
      font-weight: normal;
    }
    .scroll {
      max-height: 560px;
      overflow: auto;
    }
    table {
      width: 100%;
    }
    /* Material's 16px cell padding makes this table wider than its sidebar column. */
    th,
    td {
      padding: 0 8px;
    }
    .numeric {
      text-align: right;
      white-space: nowrap;
    }
  `,
})
export class BrandSummaryTable {
  readonly rows = input.required<readonly BrandSummaryRow[]>();

  /** Brands currently chosen as a filter. */
  readonly selected = input<readonly string[]>([]);

  readonly sort = input<SortState<BrandSortKey> | null>(null);

  /** The brand the user ticked or unticked. */
  readonly brandToggle = output<string>();

  readonly sortChange = output<SortState<BrandSortKey> | null>();

  protected readonly columns = ['brand', 'count', 'averageRating'];

  protected readonly selectedBrands = computed(() => new Set(this.selected()));

  protected readonly trackByBrand = (_index: number, row: BrandSummaryRow): string => row.brand;

  protected onSort(event: Sort): void {
    const key = BRAND_SORT_KEYS.find((candidate) => candidate === event.active);
    this.sortChange.emit(key && event.direction ? { key, direction: event.direction } : null);
  }
}
