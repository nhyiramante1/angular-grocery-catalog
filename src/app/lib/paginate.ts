export interface Page<T> {
  rows: T[];
  /** The page actually returned, after clamping into range. */
  page: number;
  pageCount: number;
  total: number;
}

/**
 * Slices one page out of the rows. An out-of-range page (for example `?page=999` typed into the
 * URL) is clamped to the nearest real page, so a hand-edited URL never shows an empty table.
 */
export const paginate = <T>(rows: readonly T[], page: number, pageSize: number): Page<T> => {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(pageCount, Math.max(1, Math.floor(page) || 1));
  const start = (current - 1) * size;

  return { rows: rows.slice(start, start + size), page: current, pageCount, total: rows.length };
};
