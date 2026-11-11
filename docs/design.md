# Grocery Catalog: component and state design

Written before any code, with Claude's help, and updated as pages were built. The decisions are listed under "Decisions", and "Built so far" says what exists and what does not.

## What the data looks like

Checked against all 13 files (3,511 products). The code in `lib/normalize.ts` handles each of these.

- **A product does not say which category file it came from,** so each product gets a `category` field when it loads. The shared-favorites URL (`fav=soda:<id>,<id>;chips:<id>`) needs it.
- **The same `productId` appears in two files for 70 products** (beer/soda 33, fruit/vegetables 33, a few others). A row is therefore identified by `category:id` (`Product.key`), never by the id alone. Table row tracking and favorites both use that key. Within one file, ids are unique.
- **Calories per serving** are in a nutrient entry with `code: "ENER-"`, but 290 of those entries have no `quantity` at all and 92 products have no calorie entry. 222 products have several nutrition entries (prepared / unprepared). Rule: take the first entry with a numeric `quantity`; otherwise the value is unknown (`null`), never 0. 2,462 products end up with a calorie value and 1,049 without.
- **Nutrition info is missing on 632 products (18%).** Some products have a nutrition entry with no nutrients list, so the detail panel must handle that.
- **456 products have a rating of 0 with 0 reviews.** That means "no reviews yet", so the rating is stored as `null` (unrated) and sorts last. A product with reviews keeps its real rating.
- **186 products have no brand.** They are grouped under the label "(No brand)" so they still appear in the brand summary and can be filtered.
- **Temperature has three values:** Ambient, Refrigerated and Frozen.
- Kroger's `categories` array repeats values (for example "Canned & Packaged" three times), so it is de-duplicated into `Product.departments`. The Category column and filter use the file category (`Product.category`).
- Each item has a `favorite` field in the raw data. It is ignored; favorites come from localStorage.
- The data files are uncompressed JSON, about 38 MB for all 13. Thumbnails are hosted on kroger.com.

## Where each piece of state lives

| State | Kind | Lives in |
|---|---|---|
| Category, search text, sort column and direction, filters, page, selected brands | URL | Read and written only by `QueryService` |
| Favorites view: the shared list (`fav`), its sort and page | URL | Read and written only by `FavoritesPage`, through `parseFavoritesQuery` / `serializeFavoritesQuery` |
| Product data per category (loading / error / loaded) | Server | `ProductDataService` signals |
| Favorites list | Shared app state | `FavoritesStore`, written to localStorage by an `effect` |
| Filtered rows, sorted rows, page rows, brand summary, counts, favorite-key set, resolved favorites | Derived | `computed` signals on the page containers |
| Typed-but-not-yet-applied search text | Local | `FilterBar` |
| The "Clear all favorites?" dialog and the "Link copied" / "Added" messages | Short-lived UI | Opened by `FavoritesPage` through Material's `MatDialog` and `MatSnackBar`; nothing is stored |

## Component tree

Everything in it is built.

```
App                            container, the shell (built): reads FavoritesStore.count
├─ NavBar                      presentational (built): [favCount], routerLink to the two pages
└─ <router-outlet>
   ├─ ProductsPage             container (built): QueryService + ProductDataService + FavoritesStore
   │  ├─ FilterBar             (built) [query, brandOptions, hasActiveFilters] → (queryChange), (clear)
   │  │                        the search box keeps its typed text locally and emits after a pause;
   │  │                        category, brand, minimum rating, temperature and nutrition are inside it
   │  ├─ ResultCount           (built) [shown, total, loading]
   │  ├─ BrandSummaryTable     (built) [rows, selected, sort] → (brandToggle), (sortChange)
   │  ├─ ProductTable          (built) [rows, sort, favoriteKeys, removable]
   │  │   │                    → (sortChange), (favoriteToggle), (remove), (open)
   │  │   └─ FavoriteButton    (built) [isFavorite, subject] → (toggle)   (knows nothing about favorites)
   │  ├─ Pager                 (built) [page, pageSize, total] → (pageChange)
   │  └─ StatusViews           (built) Loading / Error [retry] / Empty [Clear filters] / Not found /
   │                           No favorites [Browse products]
   ├─ ProductDetailPage        container (built): route id and ?cat=, ProductDataService, FavoritesStore
   │  ├─ StatusViews           (the same one: loading, error, not found)
   │  └─ ProductDetail         (built) [product, isFavorite] → (favoriteToggle)
   │      ├─ NutritionPanel    (built) [nutrition, ingredients]; says what is missing
   │      └─ FavoriteButton    (the same reusable one)
   └─ FavoritesPage            container (built): the route's query (?fav=, sort, page), FavoritesStore,
      │                        ProductDataService, MatDialog, MatSnackBar, Clipboard.
      │                        Its own Copy link and Clear all buttons sit in its template.
      ├─ SharedListBanner      (built, shared view only) [total, unavailable, newCount] → (addAll), (showMine)
      ├─ StatusViews           (the same one: loading, error, no favorites)
      ├─ ProductTable          (the same one) removable in your own list; hearts in a shared list
      │   └─ FavoriteButton    (shared view only)
      ├─ Pager                 (the same one)
      └─ ConfirmDialog         (built) opened by the page through MatDialog; closes with true or false
```

Only the pages and the `App` shell inject services or touch the URL. Everything below them gets data through inputs and reports back through outputs. (`NavBar` uses the `routerLink` directive, which is declarative navigation and not a service call.)

Shared pieces: `FavoriteButton` is used in the product table and the detail view. `ProductTable`, `Pager` and `StatusViews` are used by more than one page. The first plan had a separate `FavoritesTable`; it was dropped because it would have repeated every column of `ProductTable`. Instead `ProductTable` has a `removable` input that swaps the heart column for a remove button, and a `(remove)` output. A planned `FavoritesToolbar` was dropped too: it would only have passed two clicks straight up, so the Copy link and Clear all buttons are in `FavoritesPage`'s own template. The first plan also had a custom `SortHeader` shared by all three tables. It was replaced by Angular Material's `matSort`, which already gives the sort arrow, `aria-sort` and the ascending, descending, off cycle; each table translates `matSortChange` into one `SortState | null` output.

## Pure functions (`lib/`, no Angular)

`filterProducts`, `sortRows` (missing values last; text vs number), `summarizeBrands`, `paginate`, `parseQuery`, `parseFavoritesQuery` and `parseFav` (all fall back to defaults on bad input), plus `categoriesOf` and `resolveFavorites` for the favorites page. These are plain functions, so they can be unit tested directly, and the URL hardening is concentrated in `lib/query-params.ts` and `lib/favorites.ts`.

## Three traces to check against the spec

- Click a sort header: Material's `matSort` reports the click to `ProductTable`, which emits `(sortChange)` to `ProductsPage`, which calls `QueryService.update` and navigates. The URL changes, the `query` signal updates, the `computed` rows recompute, and the table receives new inputs. Back and forward work because the URL is the source of truth.
- Toggle a favorite: `FavoriteButton` emits to `ProductTable` (as `(favoriteToggle)`), then to the page, which calls `FavoritesStore.toggle`. One signal changes; the table's buttons, the nav badge, the favorites page, and localStorage all update from it.

- Add a shared list: `SharedListBanner` emits `(addAll)` to `FavoritesPage`, which calls `FavoritesStore.addAll` with the products that were found (never the ones that could not be). `mergeFavorites` keeps the existing list and appends only new entries. The banner's `newCount` input drops to 0, so its button turns into a disabled "All in your favorites", and the nav badge goes up, both from the same signal.

To avoid prop drilling, `ProductTable` renders its own cells (no separate row component), so `FavoriteButton` sits one level below it and the favorite-key set is a single hop that the table uses.

## URL parameters (products page)

| Parameter | Meaning | Default (left out of the URL) |
|---|---|---|
| `cat` | One of the 13 categories | all |
| `q` | Search text, matched against description and brand; every word must match | empty |
| `brand` | Repeated once per selected brand | none |
| `minRating` | 0 to 5 | 0 (any) |
| `temp` | `ambient`, `refrigerated` or `frozen` | any |
| `nutrition` | `1` to show only products with nutrition info | off |
| `sort`, `dir` | Product table column and `asc` / `desc` | no sort |
| `bsort`, `bdir` | Brand summary table column and direction | no sort |
| `page`, `size` | Page number and rows per page (10, 25, 50 or 100) | 1, 25 |

`parseQuery` reads these and never throws. Unknown values fall back to the defaults; sort columns, categories and temperatures are checked against fixed allow-lists; numbers must be plain digits; text is trimmed and capped at 100 characters; at most 25 brands are read.

## URL parameters (favorites page)

| Parameter | Meaning | Default (left out of the URL) |
|---|---|---|
| `fav` | A shared list, `soda:<id>,<id>;chips:<id>`. Present means "show this list read-only" | absent: your own list |
| `sort`, `dir` | Table column and `asc` / `desc`, the same keys as the products table | no sort (the order saved) |
| `page`, `size` | Page number and rows per page | 1, 25 |

`parseFavoritesQuery` reads these and never throws. `fav` goes through `parseFav`, which keeps only known categories and all-digit ids, drops each bad group or id on its own instead of rejecting the whole link, removes repeats, ignores anything over 20,000 characters and keeps at most 1,000 entries. An empty `fav=` is still a shared list, just one with nothing in it, so the page says so instead of quietly showing your own list.

## Decisions

- **Default view is all categories** (13 fetches, about 38 MB uncompressed, rows appear as each file arrives).
- **Brand summary table:** clicking a brand toggles it in the same `brand=` URL filter the product table uses. The summary itself is built from the products filtered by everything except brand, so choosing a brand does not shrink the summary to one row.
- **Pagination,** not virtual scrolling, so the page number lives in the URL.
- **`NavBar` uses `routerLink` directly** for its links. It is declarative navigation, not a service call, and `AppShell` (the container) still supplies the badge count as an input.
- **Opening `/product/:id` cold.** The URL has no category, and the same id can exist in two files. `ProductDataService.lookup(id, hint)` first tries an optional `?cat=soda` hint, which loads only that file. If the hint is missing, invalid, or does not hold the product, it loads all 13 categories and searches them; where the id exists in several files the hinted one wins, then the first in the usual category order. A malformed id is rejected without loading anything, "not found" is only reported when every category loaded, and links the app creates carry the hint.
- **The favorites page loads only the files its list needs.** `categoriesOf` lists the categories in the list, and an `effect` asks `ProductDataService.loadCategories` for them. Files already loaded (for example from the products page) are not fetched again.
- **A favorite is looked up by `category:id` in a `Map`** that `ProductDataService` builds once per file arrival (`byKey`), not by scanning a file per favorite. `findFavorite` returns the product, `null` when its file loaded without it, or `undefined` while its file is not loaded (or failed), so a product is never called missing just because its file is slow.
- **Favorites whose product is gone are kept, not deleted.** In your own list the count says how many could not be found; in a shared list the banner says it. "Add all" adds only products that were found.
- **The shared view is read-only for the list, not for your favorites.** It has no remove buttons and no Clear all, but each row keeps the heart, which shows and changes your own favorites. The spec asks for a favorite control on every product row.
- **Copy link** builds `/favs?fav=...` from the list on screen (your own, or the shared one) with the router's `createUrlTree`, so the encoding matches what the router reads back. It tries `navigator.clipboard.writeText` (a promise that rejects when the page may not write to the clipboard), falls back to the CDK's `Clipboard.copy`, and if both fail shows "Couldn't copy the link" with an "Open it" action that navigates to the link.
- **Clear all asks first** in a Material dialog (`ConfirmDialog`), because it cannot be undone. Remove does not ask; it is one row and the heart on the products page puts it back.

## Behaviors worth knowing

- **Search is a substring match, every word must match.** `cola` also finds "Chocolate" (547 of 3,511 products), because "chocolate" contains "cola". Matching whole words or word starts would change that; nothing has been decided.
- **The brand summary and the product table disagree on purpose about the brand filter:** the table is filtered by the chosen brands, the summary is not, so every brand stays tickable.
- **The paginator's range label ("1 – 25 of 3511") has no thousands separator,** unlike `ResultCount` ("3,511"). Material's default label; a custom `MatPaginatorIntl` would change it.
- **The Favorites badge is Material's default size, not "small".** A small Material badge is a bare dot with the number hidden. It was a dot until the detail-page check noticed it.
- **The brand sidebar column is up to 380 px wide.** At 340 px the "Avg rating" column was clipped and the table scrolled sideways (found in the browser check).
- **Opening a product is a button in the description cell, not a link.** `ProductTable` emits `(open)` and `ProductsPage` navigates to `/product/<id>?cat=<category>`. A button cannot be opened in a new tab or copied as a link; a `routerLink` in the cell would allow that, at the cost of the table knowing about routes. Nothing has been decided.
- **"Back to products" goes to plain `/products`,** so it forgets the filters you came from. The browser's Back button returns to them.
- **The nutrition panel leaves out nutrient lines with no value.** About a third of the 41,651 nutrient lines have neither an amount nor a daily value (28,209 are kept), and a table of dashes says nothing. The panel says so in a footnote. Lines are shown in the order of a US nutrition label.
- **Nutrient units come from a short list of codes that mean one thing** (`GRM` g, `MGM` mg, `MC` mcg, `E14` kcal, `NIU` IU, `KJO` kJ, `MLT` ml). Other codes, such as `D70` on lines like "Vitamin C", are not trusted, so those lines show a number with no unit (781 lines).
- **A product can have several nutrition labels** (222 do). All are shown, each with its serving size, since the preparation state is often "Unspecified".

## Still open

Nothing blocking.

## Built so far

- `models/product.ts`: `Product`, `RawProduct`, `FavoriteRef`, the 13 `CATEGORIES`, `Temperature`, `productKey`, `brandLabel`.
- `models/query.ts`: `ProductQuery`, `SortState`, the sort-key lists, page sizes, `createDefaultQuery`.
- `lib/normalize.ts`: raw JSON to `Product`, with `parseCategoryFile` for a whole file.
- `lib/filter.ts`, `lib/sort.ts`, `lib/brands.ts`, `lib/paginate.ts`: filtering, sorting (missing values last), brand summary, pagination.
- `lib/query-params.ts`, `lib/query-state.ts`: URL parsing and writing, patching the query, clearing filters.
- `lib/favorites.ts`: shared-link parsing and writing, localStorage parsing, merge, toggle and remove.
- `services/product-data-service.ts`: `ProductDataService`. Server state: one `CategoryState` per category (idle, loading, loaded or error) in a signal, with computed `allProducts`, `isLoading`, `loadedCount`, `failedCategories` and `errors`. Uses `fetch`, shares one request between simultaneous callers, supports retry, and provides `lookup()` for the detail page.
- `services/favorites-store.ts`: `FavoritesStore`. Shared app state: the favorites list as a signal, a computed `count` and a computed `keys` set for fast lookups, and an `effect` that saves every change to localStorage (read once at startup, and tolerant of missing or blocked storage).
- `services/query-service.ts`: `QueryService`. URL state: reads the router's query params with `toSignal`, exposes `query` as a `computed` (with an equality check so unrelated navigations do not re-run everything), and writes through `update(patch)` and `clearAllFilters()`, which navigate. The only code that reads or writes the products URL.
- `app.routes.ts`: `/` and unknown paths redirect to `/products`; `/products` is `ProductsPage`, `/product/:id` is `ProductDetailPage` and `/favs` is `FavoritesPage`.
- `App` (the shell), `NavBar`, `FilterBar`, `ResultCount`, `BrandSummaryTable`, `ProductTable`, `Pager`, `StatusViews`, `FavoriteButton` in `components/`, and `ProductsPage` in `pages/`.
- Material 22 with the M3 theme; the Material Symbols font is set as the icon font in `app.config.ts`.
- `lib/nutrition.ts` and `lib/raw-values.ts`: nutrition labels (serving size, servings per package, nutrients in label order, units) and the small readers shared with `normalize.ts`. `normalize.ts` now also keeps a large `imageUrl`, `ingredients` and `nutrition` on each `Product`.
- `ProductDetailPage` (container), `ProductDetail` and `NutritionPanel` (components), the `product/:id` route, and the `(open)` output on `ProductTable`. The page reads `:id` and `?cat=` from the route and finds the product with a `resource()` that asks `ProductDataService.lookup()`, so a slow answer for an old id can never replace the answer for the current one. "Not found" is only shown when every file loaded; otherwise it is an error with Retry.
- The favorites page (Nov 10, Claude New): the `favs` route, `FavoritesPage` (container), `SharedListBanner` and `ConfirmDialog` (components), the `removable` input and `(remove)` output on `ProductTable`, the `noFavorites` view and `(browse)` output on `StatusViews`, `FavoritesQuery` in `models/query.ts`, `parseFavoritesQuery` and `serializeFavoritesQuery` in `lib/query-params.ts`, `categoriesOf` and `resolveFavorites` in `lib/favorites.ts`, and `loadCategories` and `findFavorite` on `ProductDataService`.
- Each file has a `.spec.ts` beside it (the small components and the banner share `small-components.spec.ts`, the two tables share `tables.spec.ts` and the detail components share `detail-components.spec.ts`). `ProductsPage`, `ProductDetailPage` and `FavoritesPage` have end-to-end specs with a stubbed `fetch`, including hostile URLs, ids and `fav` links. 463 tests in 20 files. Run them with `npm test -- --watch=false` or `npx ng test --watch=false`. Two deliberate breakages of `FavoritesPage` were tried and caught: making Add all replace instead of merge (1 test failed) and ignoring the shared list (7 failed).
- Checked in Chrome on `/products`: sort, debounced search, brand tick, paging, Back and Forward, favorites (with a reload), a `?cat=` deep link, hostile and junk URLs, and an empty console.
- Checked in Chrome on `/product/:id`: opening a row, the large picture loading, a full label, a label with no values, a product with several labels, an ingredients-only product, a link with no hint (loads all 13 files), an unknown id, a hostile id, the favorite heart and the nav count, and Back to products.

- Checked in the app's browser on `/favs` (localhost:4200): your own list, remove, sort written to the URL, Clear all with Cancel and with confirm, the empty state, Copy link and its message, a shared link mixing a product you already had, new products, an unknown id and junk groups, Add all (merged with no repeats; your own list untouched until then), several hostile `fav` links, and an empty console. Not checked: copying over plain http from another computer, which is the case the fallback exists for.

Not built yet:

- `README.md`.
