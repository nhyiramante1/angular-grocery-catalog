import { Component, input, output } from '@angular/core';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { PAGE_SIZES } from '../models/query';

export interface PageChange {
  /** 1-based, like the `page` parameter in the URL. */
  page: number;
  pageSize: number;
}

/** Paging controls. Takes the position in and reports where the user wants to go. */
@Component({
  selector: 'app-pager',
  imports: [MatPaginator],
  template: `
    <mat-paginator
      [length]="total()"
      [pageIndex]="page() - 1"
      [pageSize]="pageSize()"
      [pageSizeOptions]="sizeOptions"
      showFirstLastButtons
      aria-label="Choose a page of products"
      (page)="onPage($event)"
    />
  `,
})
export class Pager {
  /** The current page, starting at 1. */
  readonly page = input.required<number>();

  readonly pageSize = input.required<number>();

  readonly total = input.required<number>();

  readonly pageChange = output<PageChange>();

  protected readonly sizeOptions = [...PAGE_SIZES];

  protected onPage(event: PageEvent): void {
    this.pageChange.emit({ page: event.pageIndex + 1, pageSize: event.pageSize });
  }
}
