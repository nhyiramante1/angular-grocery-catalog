# Grocery Catalog

A single-page app for browsing about 3,500 real Kroger products, built with **Angular 22, Angular Material and TypeScript** as a course project. Products load one category file at a time from the instructor's data host. You can sort, search and filter them in tables, open any product on its own page, and keep a favorites list that survives a reload and can be shared as a link. Sort, filters, search, category and page all live in the URL, so any view can be bookmarked or shared, and Back and Forward step through changes.

Built for a Web Development course taught by Prof. Victor Norman, Calvin University, Fall 2026.
Starter code by Prof. Victor Norman: an empty repository and the product data, which loads from his data host. My work: the whole Angular app, its services, components, pages and tests.

![The products page: filters, the brand summary and the sortable table](docs/screenshot-products.png)

![One product's page](docs/screenshot-product.png)

## 1. How to run it

You need a current Node.js LTS (this was built with Node 24) and an internet connection, because the data is fetched live from `https://grocery-browser-vtn2.web.app/data/`. Nothing from the data host is stored in this repository.

```bash
npm install
npm run dev
```

Then open http://localhost:4200.

Other commands:

```bash
npm test -- --watch=false   # 463 unit and end-to-end tests (Vitest)
npm run build               # production build into dist/
```

## 2. Component diagram

Containers (pages, and the `App` shell) are the only components that use services or the URL. Everything below them gets data through inputs `[...]` and reports back through outputs `(...)`.

```
App                            container (the shell): reads FavoritesStore.count
├─ NavBar                      [favCount]; routerLink to Products and Favorites
└─ <router-outlet>
   ├─ ProductsPage             container: QueryService + ProductDataService + FavoritesStore
   │  ├─ FilterBar             [query, brandOptions, hasActiveFilters] → (queryChange), (clear)
   │  ├─ ResultCount           [shown, total, loading]
   │  ├─ BrandSummaryTable     [rows, selected, sort] → (brandToggle), (sortChange)
   │  ├─ ProductTable          [rows, sort, favoriteKeys] → (sortChange), (favoriteToggle), (open)
   │  │   └─ FavoriteButton    [isFavorite, subject] → (toggle)
   │  ├─ Pager                 [page, pageSize, total] → (pageChange)
   │  └─ StatusViews           loading / error → (retry) / empty → (clear)
   ├─ ProductDetailPage        container: route :id and ?cat= + ProductDataService + FavoritesStore
   │  ├─ StatusViews           loading / error → (retry) / not found
   │  └─ ProductDetail         [product, isFavorite] → (favoriteToggle)
   │      ├─ NutritionPanel    [nutrition, ingredients]
   │      └─ FavoriteButton    (the same component)
   └─ FavoritesPage            container: route ?fav=, sort, page + FavoritesStore + ProductDataService
      ├─ SharedListBanner      [total, unavailable, newCount] → (addAll), (showMine)   (shared list only)
      ├─ StatusViews           loading / error → (retry) / no favorites → (browse)
      ├─ ProductTable          (the same component) [removable] → (remove), (sortChange), (open)
      │   └─ FavoriteButton    (in a shared list only)
      ├─ Pager                 (the same component)
      └─ ConfirmDialog         opened by the page with MatDialog for "Clear all"
```

`ProductTable`, `Pager`, `StatusViews` and `FavoriteButton` are each used by more than one page and don't know which page they're on. `ProductTable` renders its own cells (there is no row component), so the set of favorite keys travels one hop, from the table to the `FavoriteButton` in each row.

The code is organised by layer:

| Folder | What is in it |
|---|---|
| `src/app/models/` | Types: `Product`, `RawProduct`, `FavoriteRef`, `ProductQuery`, `FavoritesQuery`, `SortState` |
| `src/app/lib/` | Pure functions with no Angular: normalizing the JSON, filtering, sorting, the brand summary, paging, reading and writing the URL, favorites |
| `src/app/services/` | `QueryService`, `ProductDataService`, `FavoritesStore` |
| `src/app/pages/` | The three page containers |
| `src/app/components/` | The presentational components |

## 3. Shared state

| State | Where it lives | Why it lives there |
|---|---|---|
| The current product query: category, search text, brands, minimum rating, temperature, "has nutrition", both tables' sort, page and page size | The URL query string, read and written only by `QueryService` (`query` is a `computed` signal over the router's query params) | A copied link or a reload has to show the identical view, and Back and Forward have to step through changes. Keeping the URL as the only copy means there is nothing to keep in sync. |
| The favorites view: a shared list (`fav`), its sort and page | The URL, read by `FavoritesPage` through `parseFavoritesQuery` | A shared list has to travel in a link, and opening one must not touch the visitor's own favorites. |
| The product being viewed | The URL path (`/product/:id`, with an optional `?cat=` hint), read by `ProductDetailPage` | Any product can be opened directly from a link. |
| Favorites | `FavoritesStore`, a root service holding a signal, saved to `localStorage` by an `effect` | The nav badge, every row's heart, the detail page and the favorites page sit in different branches of the tree and must all change at once. A root store lets each container read the same signal without passing the list through components that don't use it. |
| Loaded products, and each category's loading / loaded / error status | `ProductDataService`, one signal holding all 13 categories | The data comes from the network, can fail, and should load only once per session. Keeping every fetch in one service means one place handles loading, errors, retry and sharing a request between pages. |
| Rows after filtering, sorting and paging; the brand summary; counts; favorites matched to products | `computed` signals in the page containers | These are derived, not stored. Working them out from their sources means they can never disagree with them, and each is worked out once rather than per row, so 3,500 rows stay instant. |
| Search text typed but not yet applied | `FilterBar` (local, a `linkedSignal`) | Nobody else needs it. Only the settled value, after a 300 ms pause, goes into the URL. |

## 4. Child-to-parent events

| Emitter | Event | Payload | Handler |
|---|---|---|---|
| `FavoriteButton` | `(toggle)` | none | `ProductTable` re-emits it as `(favoriteToggle)` with the row's product; `ProductDetail` re-emits it as its own `(favoriteToggle)` |
| `FilterBar` | `(queryChange)` | `Partial<ProductQuery>` (only what changed) | `ProductsPage.onQueryChange` → `QueryService.update(patch)` |
| `FilterBar` | `(clear)` | none | `ProductsPage.onClearFilters` → `QueryService.clearAllFilters()` |
| `BrandSummaryTable` | `(brandToggle)` | brand name (`string`) | `ProductsPage.onBrandToggle` adds or removes it from `brands` → `QueryService.update` |
| `BrandSummaryTable` | `(sortChange)` | `SortState<BrandSortKey> \| null` | `ProductsPage.onBrandSort` → `QueryService.update({ brandSort })` |
| `ProductTable` | `(sortChange)` | `SortState<ProductSortKey> \| null` | `ProductsPage.onSort` → `QueryService.update({ sort })`; `FavoritesPage.onSort` → navigates with the new sort |
| `ProductTable` | `(favoriteToggle)` | `Product` | `ProductsPage.onFavoriteToggle` and `FavoritesPage.onFavoriteToggle` → `FavoritesStore.toggle(product)` |
| `ProductTable` | `(open)` | `Product` | `ProductsPage.onOpen` and `FavoritesPage.onOpen` → navigate to `/product/<id>?cat=<category>` |
| `ProductTable` | `(remove)` | `Product` | `FavoritesPage.onRemove` → `FavoritesStore.remove(product)` |
| `Pager` | `(pageChange)` | `PageChange` (`{ page, pageSize }`) | `ProductsPage.onPageChange` → `QueryService.update(change)`; `FavoritesPage.onPageChange` → navigates with the new page |
| `ProductDetail` | `(favoriteToggle)` | none | `ProductDetailPage.onFavoriteToggle` → `FavoritesStore.toggle(product)` |
| `StatusViews` | `(retry)` | none | `ProductsPage.onRetry` and `FavoritesPage.onRetry` → `ProductDataService.retryFailed()`; `ProductDetailPage.onRetry` → reloads its lookup |
| `StatusViews` | `(clear)` | none | `ProductsPage.onClearFilters` |
| `StatusViews` | `(browse)` | none | `FavoritesPage.onBrowse` → navigate to `/products` |
| `SharedListBanner` | `(addAll)` | none | `FavoritesPage.onAddAll` → `FavoritesStore.addAll(found products)`, which merges without repeats |
| `SharedListBanner` | `(showMine)` | none | `FavoritesPage.onShowMine` → navigate to `/favs` |
| `ConfirmDialog` | `afterClosed()` | `boolean` (or `undefined` if dismissed) | `FavoritesPage.onClearAll` → `FavoritesStore.clear()` only when the answer is `true` |

## 5. Example deep links

With `npm run dev` running:

1. http://localhost:4200/products?cat=soda&minRating=4&sort=calories&dir=asc&size=10, sodas rated 4 or more, fewest calories first, 10 per page ("Showing 207 of 300 products").
2. http://localhost:4200/products?q=chocolate&brand=Hershey%27s&brand=Lindt&sort=rating&dir=desc&bsort=count&bdir=desc, a "chocolate" search narrowed to Hershey's and Lindt (84 products), highest rated first, with the brand summary sorted by product count.
3. http://localhost:4200/product/0004900056292?cat=soda, one product's detail page, opened directly. The `cat` hint means only the soda file loads; without it, all 13 files load and are searched.

## 6. Example shared favorites link

http://localhost:4200/favs?fav=chips:0002840073738,0002840069435;soda:0004900007546

This opens two Frito-Lay variety packs and a Coca-Cola under a "shared list" banner, read-only. The visitor's own favorites don't change unless they click **Add all to my favorites**, which merges the list into theirs without repeats. A hand-edited `fav` link keeps only the entries with a known category and a numeric id, and the banner says how many of those products could not be found.

## 7. State Walkthrough

### 1. Sorting products

I keep the sorting state in the URL, with `QueryService` responsible for reading and updating it. This is useful because if someone refreshes the page or shares the link, the sorting they selected won't be lost.

`ProductsPage` reads the query from `QueryService`, uses it to work out the sorted products, and passes the current sort and product rows down to `ProductTable` through inputs.

When a user clicks a column header, like Rating, Angular Material detects the change. `ProductTable` converts that into the sorting format used by the app and emits a `sortChange` event. I learned that `output()` declares the event, while `.emit()` actually sends it to the parent.

`ProductsPage` listens for that event through `(sortChange)="onSort($event)"`. Its `onSort` method then calls `QueryService.update({ sort })`. This updates the URL, which causes the computed sorting results to update and get passed back to the table.

The table doesn't own the sorting preference. It reports what the user wants to do, while the parent coordinates the change.

### 2. Changing filters and search

The main filter state, such as category, search text, minimum rating, and temperature, also lives in the URL through `QueryService`. This lets users return to the same filtered view by refreshing the page or sharing a link.

`ProductsPage` passes the current query down to `FilterBar`, along with information such as the available brands and whether any filters are active.

When a filter changes, `FilterBar` emits `queryChange`. The event carries a `Partial<ProductQuery>`, which means it only needs to contain the properties that changed instead of the entire query.

`ProductsPage` handles this with `onQueryChange(patch)` and passes the patch to `QueryService.update(patch)`. The updated URL is read back into the query signal, and the products are filtered again.

The search box also has its own temporary local state while the user is typing, so every keystroke doesn't immediately have to become a URL update.

### 3. Selecting and removing brands

The selected brands are stored as part of the query state in the URL. I keep them there because the brands someone selects affect which products they see, and that selection should remain when they refresh or share the page.

`ProductsPage` gets the selected brands from the query and passes the information down to `BrandSummaryTable`. It also passes down the calculated brand summary rows.

When the user selects or deselects a brand, `BrandSummaryTable` emits a `brandToggle` event containing the brand name. `ProductsPage` receives that event through its `onBrandToggle` method.

This method checks whether the brand is already in the selected brands array. If it is, it uses `filter()` to create an array without that brand. Otherwise, it uses the spread operator to create a new array with the brand added.

Finally, `ProductsPage` calls `QueryService.update({ brands: ... })`. The query changes, and the displayed products update accordingly.

### 4. Changing pages

The current page number and page size are also part of the URL query state. This is helpful because a user can return to the same page of results instead of always starting from page one.

`ProductsPage` calculates which product rows belong on the current page and passes those rows to `ProductTable`. It also passes the current page, page size, and total number of matching results down to `Pager`.

When the user changes pages or the number of rows shown, `Pager` emits a `pageChange` event. `ProductsPage` handles it with `onPageChange(change)` and calls `QueryService.update(change)`.

The query changes, the computed pagination result is recalculated, and the page passes the new rows down to the table.

### 5. Adding and removing favorites

Favorites are different from the other examples because they live in `FavoritesStore`, rather than `QueryService`. They are also saved in the browser's `localStorage`.

The reason for this is that favorites are needed in different parts of the app. For example, when someone favorites a product on the Products Page, that change should also be reflected in the Favorites Page and in the favorites count in the navbar. Storing favorites only inside `ProductsPage` would make sharing that state between these parts more difficult.

`ProductsPage` reads the favorite keys from `FavoritesStore` and passes them down to `ProductTable`. The table passes the appropriate favorite status to each `FavoriteButton`, so the heart can show whether the product is already saved. Separately, the app shell reads the favorites count from the store and passes it to `NavBar`.

When a user clicks the heart, `FavoriteButton` emits a `toggle` event. `ProductTable` handles that event and emits `favoriteToggle`, carrying the selected product to `ProductsPage`.

`ProductsPage` handles it with `onFavoriteToggle(product)` and calls `this.favorites.toggle(product)`. The store adds or removes the product, updates the shared state, and persists the favorites to `localStorage`.

This allows different parts of the application to stay in sync without passing the favorites list through every component.

## Notes on the less obvious code

Most of this code was written with an AI assistant (Claude). These are the places that are idiomatic Angular or easy to misread, and why they are written that way. `docs/design.md` records the design decisions, and `docs/walkthrough.md` goes through the code file by file.

- **The query signal is never set by hand** (`services/query-service.ts`). `query` is `computed(() => parseQuery(this.params()))`, where `params` is the router's `queryParamMap` turned into a signal with `toSignal`. Changing the query means navigating; the URL changes and the signal follows. That is why Back, Forward, reloads and shared links need no extra code. The `{ equal: sameQuery }` option stops downstream `computed`s from re-running when a navigation leaves the query unchanged.
- **URLs are untrusted** (`lib/query-params.ts`, `lib/favorites.ts`). Every parameter is checked on its own and falls back to its default: sort columns and categories against fixed lists, numbers as plain digits only, text capped at 100 characters. A broken `fav` link drops bad entries one by one instead of rejecting the whole link.
- **`null` versus `[]` in `parseFav`.** `null` means "no shared link"; `[]` means "a shared link with nothing usable in it". `FavoritesPage` picks its list with `this.query().shared ?? this.favorites.favorites()`, so an empty or junk link shows an empty shared list instead of quietly showing your own.
- **`findFavorite` answers in three ways** (`services/product-data-service.ts`): the product, `null` when its file loaded without it, or `undefined` while its file hasn't loaded. Without that, every favorite would briefly show as "could not be found" while its file was still downloading.
- **The search box** (`components/filter-bar.ts`) keeps what you type in a `linkedSignal`, which resets itself when the URL's search changes (Back, Clear filters). `toObservable` plus RxJS `debounceTime(300)` sends only the settled text up, and a `filter` stops it echoing back the value the URL already has.
- **`resource()` on the detail page** (`pages/product-detail-page.ts`) wraps the async lookup in signals and ignores answers to older requests, so a slow response for a previous product can never replace the current one.
- **Sorting reads each value once** (`lib/sort.ts`). Rows are paired with their sort value before sorting, so the comparator doesn't recompute it tens of thousands of times. Missing values (`null`, an empty string) always sort last, in both directions.
- **Unknown is `null`, never 0** (`lib/normalize.ts`). A product with no calorie data or no reviews gets `null`, shown as a dash and sorted last, rather than a 0 that would look real.
- **Saving favorites** is one `effect` in `FavoritesStore` that writes the list to `localStorage` whenever it changes, inside a `try`/`catch` because storage can be missing or blocked.
- **Copy link** (`pages/favorites-page.ts`) awaits `navigator.clipboard.writeText`, which rejects when the page isn't allowed to write to the clipboard. `.catch` falls back to the CDK's older copy method, and if that fails too, a message offers to open the link instead.

## About this README

Sections 1 to 6 and the notes above were drafted with AI help (Claude) and checked against the code. Section 7, the state walkthrough, is my own writing.
