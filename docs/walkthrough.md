# Grocery Catalog: the full walkthrough

A long-form explanation of this project: what it asks for, what has been built so far, and how the code works, with the real code and the reasoning behind it. First written on Nov 10, 2026, after the Products page was finished, and brought up to date the same night after the product detail page and the favorites page were built. Every page in the spec now exists; section 11 lists what is left (the README and a commit).

How to use it: read sections 1 to 4 for the context, 5 to 7 when you want to understand a file, and 8 to 11 for how the pieces move together, how it was tested, and what is left. Every code block comes from the repository. Some are shortened or reflowed to fit (`// …` marks lines left out, and a few type annotations or variable names are trimmed), so check the file itself when exact wording matters.

**Contents**

1. [The assignment](#1-the-assignment)
2. [The data, and what it forced](#2-the-data-and-what-it-forced)
3. [The big idea: four kinds of state](#3-the-big-idea-four-kinds-of-state)
4. [The architecture](#4-the-architecture)
5. [The stack and the project layout](#5-the-stack-and-the-project-layout)
6. [The code, bottom to top](#6-the-code-bottom-to-top)
7. [The components](#7-the-components)
8. [Following the data: ten scenarios](#8-following-the-data-ten-scenarios)
9. [Testing](#9-testing)
10. [What was checked in a real browser](#10-what-was-checked-in-a-real-browser)
11. [What is built, what remains, what to know](#11-what-is-built-what-remains-what-to-know)
12. [SLO map](#12-slo-map)
13. [Angular concepts used, in plain words](#13-angular-concepts-used-in-plain-words)
14. [Running it](#14-running-it)

---

## 1. The assignment

### The course context

Web Development (web development, Prof. Victor Norman, Calvin University). The project is due Wednesday Nov 11, 2026, with no clock time stated. Earlier Web Development assignments were due at 9:15 AM, so that is worth keeping in mind. The board card is #616. The assignment is built in a repo created from GitHub Classroom, `angular-grocery-catalog`.

The assignment is graded against the course's Student Learning Outcomes (SLOs), not just against "does it work". The ones this assignment exercises are J1, J4A, J5A, AJ2A, T1A, T2A, SR1A, SR4A, P5 and Q1 to Q4 (section 12 says where each one shows up). The spec allows AI for the code and most of the README, with one exception: the second half of the README's state walkthrough (where state is stored, how it is passed down, which events carry it back up) must be written by you, in your own words.

### What you build

A single-page application that lets a user browse about 3,500 real Kroger products. Required stack: **Angular, Angular Material and TypeScript**. The data is hosted by the instructor, one JSON file per category:

```
https://grocery-browser-vtn2.web.app/data/<category>.json
```

There are 13 categories (beer, bread, chips, chocolate, cookies, fruit, meat, medication, seasonings, soda, soup, vegetables, vitamins), 3,511 products in all, about 38 MB uncompressed. Three rules about the data: never copy the files into the repo, never call the Kroger API, and never use credentials.

### What the spec asks for

Grouped by theme rather than in the spec's order:

**The product table.** Columns: thumbnail, description, brand, category, size, rating, review count, calories per serving. It must be sortable (text and numbers), searchable by text, and filterable by at least three more things. It needs pagination and a "Showing X of Y" count.

**A second table.** A brand summary table whose choices filter the product table.

**The URL is the source of truth.** Sort, filters, search, category and page all live in the URL, so a copied link opens the same view and Back/Forward work. Hand-edited or hostile URLs must fall back to sensible defaults instead of breaking. Each product also has its own URL, `/product/:id`.

**Favorites.**
- Saved in localStorage.
- The nav bar shows a live count badge.
- A favorites view that sorts, can remove items, and has "clear all".
- A shareable read-only URL like `/favs?fav=soda:<id>,<id>;chips:<id>`, shown under a banner, with an "Add all to my favorites" button that merges into the visitor's own list.

**Component design.** This is the real point of the assignment.
- A genuine hierarchy of components.
- State flows down through inputs, up through outputs, and across through a shared store.
- Only page-level containers touch services or the URL.
- No prop drilling.
- Reusable components don't know where their data comes from.

**Quality bar.** Loading, error and empty states. No console errors or warnings. `npm install && npm run dev` must work. A `README.md` is required.

### Why the component design is the point

A table with sorting is easy to write as one giant component. The assignment is testing whether you can split it so that each piece of state has exactly one home, and then *explain why*. Section 3 is that explanation.

---

## 2. The data, and what it forced

All 13 files were downloaded and checked. These findings are not trivia: each one dictated a decision in the code.

| Finding | What it forced |
|---|---|
| A product doesn't say which category file it came from | `normalizeProduct(raw, category)` stamps a `category` on every product when it loads. Shared favorites links (`soda:<id>`) need it. |
| **70 product ids appear in two files** (beer and soda share 33, fruit and vegetables share 33, a few others) | A row is identified by **`category:id`**, never by id alone. This is `Product.key`. Table row tracking and favorites both use it. |
| Calories live in a nutrient with `code: "ENER-"`, but 290 of those entries have **no `quantity`**, and 92 products have no calorie entry at all. 222 products have several nutrition entries (prepared and unprepared) | Take the first entry that has a numeric `quantity`; otherwise the value is unknown, `null`, **never 0**. 2,462 products end up with calories and 1,049 without. |
| **456 products have a rating of 0 with 0 reviews** | That means "no reviews yet", so the rating is stored as `null` (unrated), shown as a dash and sorted last. |
| 186 products have no brand | They are grouped under the label "(No brand)" so they still appear in the brand summary and can be filtered. |
| 632 products (18%) have no nutrition information | A table cell shows a dash, and the detail page's `NutritionPanel` says there is no nutrition information instead of drawing an empty label. |
| Temperature is `Ambient`, `Refrigerated` or `Frozen` | A fixed list (`TEMPERATURES`), lower-cased on load. |
| Kroger's `categories` array repeats values (for example "Canned & Packaged" three times) | De-duplicated into `Product.departments`. The Category column and filter use the file category. |
| Each item has a `favorite` field in the raw data | Ignored. Favorites come from localStorage. |
| ~38 MB of JSON | The default view loads all 13 files, with rows appearing as each file arrives. A single category (`?cat=soda`) loads only its file. |

The "null, never 0" rule is the most important one. Showing 0 calories for a product whose calories are unknown would be a lie, and sorting by calories ascending would put every unknown product at the top. Representing "unknown" as `null` lets the sort put them last in *both* directions and lets the table show a dash.

---

## 3. The big idea: four kinds of state

Every design decision comes from asking one question about a piece of state: **who needs it, and what should happen to it when the page is reloaded or shared?** The answer picks its home. (This is SLO SR1A.)

| Kind | Examples | Lives in | Why |
|---|---|---|---|
| **URL state** | category, search text, sort column and direction, filters, page, selected brands | The query string, read and written only by `QueryService` | A copied link opens the identical view. Back and Forward step through changes. A reload keeps your place. |
| **URL state** (favorites page) | a shared list (`fav`), its sort and page; the product id on `/product/:id` | The URL, read by the page that owns it (`FavoritesPage`, `ProductDetailPage`) | A shared list has to travel in a link, and opening it must not touch your own list. |
| **Server state** | each category's products, and whether it is loading, loaded or failed | `ProductDataService` signals | It comes from somewhere else, can fail, and only needs loading once. Fetching stays in one place. |
| **Shared app state** | the favorites list | `FavoritesStore`, saved to localStorage by an `effect` | The nav badge, every row's heart and the favorites page sit in different branches of the tree but must change together, instantly. |
| **Local state** | text typed in the search box but not yet applied | The component that owns it (`FilterBar`) | Nobody else cares. Keeping it local keeps the URL clean and the stores small. |
| *Derived* (not stored) | filtered rows, sorted rows, the current page, the brand summary, counts, a favorites list matched to products | `computed` signals on the page | Never copied by hand, so it can never disagree with its source. Worked out once, so 3,500 rows stay instant. |

A good test of this table: in the Products page, the sort column is URL state, not component state. When you click a header, the table does not remember the sort. It reports the click, the page changes the URL, and the new sort comes back down as an input. Everything that makes Back and shared links work follows from that.

---

## 4. The architecture

### The component tree

Everything is built:

```
App                            container, the shell: reads FavoritesStore.count
├─ NavBar                      [favCount], routerLink to the pages
└─ <router-outlet>
   ├─ ProductsPage             container: QueryService + ProductDataService + FavoritesStore
   │  ├─ FilterBar             [query, brandOptions, hasActiveFilters] → (queryChange), (clear)
   │  ├─ ResultCount           [shown, total, loading]
   │  ├─ BrandSummaryTable     [rows, selected, sort] → (brandToggle), (sortChange)
   │  ├─ ProductTable          [rows, sort, favoriteKeys] → (sortChange), (favoriteToggle), (open)
   │  │   └─ FavoriteButton    [isFavorite, subject] → (toggle)
   │  ├─ Pager                 [page, pageSize, total] → (pageChange)
   │  └─ StatusViews           loading / error [retry] / empty [Clear filters]
   ├─ ProductDetailPage        container: route id and ?cat= + ProductDataService + FavoritesStore
   │  ├─ StatusViews           loading / error [retry] / not found
   │  └─ ProductDetail         [product, isFavorite] → (favoriteToggle)
   │      ├─ NutritionPanel    [nutrition, ingredients]
   │      └─ FavoriteButton    the same one
   └─ FavoritesPage            container: route query (?fav=, sort, page) + FavoritesStore
      │                        + ProductDataService + MatDialog + MatSnackBar + Clipboard
      ├─ SharedListBanner      [total, unavailable, newCount] → (addAll), (showMine)   (shared view only)
      ├─ StatusViews           loading / error [retry] / no favorites [Browse products]
      ├─ ProductTable          the same one, with [removable] → (remove) in your own list
      │   └─ FavoriteButton    in a shared list only
      ├─ Pager                 the same one
      └─ ConfirmDialog         opened by the page through MatDialog for "Clear all"
```

`ProductTable`, `Pager`, `StatusViews` and `FavoriteButton` each appear under more than one page. That reuse is the point: none of them knows which page it is on.

### The rules that make it a hierarchy and not a pile

1. **Only containers inject services.** `App`, `ProductsPage`, `ProductDetailPage` and `FavoritesPage` are the only components that call `inject(...)` on a service. Everything below them has `input()`s and `output()`s and nothing else.
2. **Inputs go down, outputs come up.** A child never mutates what it is given. It reports what the user did, and its parent decides what that means.
3. **Anything far apart shares through a store.** The nav badge and a table row's heart are in different branches. They don't pass messages; they read the same signal.
4. **No prop drilling.** `ProductTable` renders its own cells (there is no `ProductRow` component), so the `favoriteKeys` set travels exactly one hop, from the table to the `FavoriteButton` inside its cells.
5. **Reusable components don't know where data comes from.** `FavoriteButton` takes a boolean and reports a click. It has no idea a favorites list exists.

One nuance: `NavBar` uses `routerLink`. That is a directive that renders an `<a href>`, which is declarative navigation, not a call to the router service, so it doesn't break rule 1. (The user chose this: "router link inside navbar".)

### The layers

```
              ┌──────────── outside the app ────────────┐
              │  address bar    Kroger JSON    localStorage
              └───────┬────────────┬──────────────┬─────┘
                      │            │              │
   services:   QueryService  ProductDataService  FavoritesStore      ← the only code that owns state
                      │            │              │
   pages:     ProductsPage · ProductDetailPage · FavoritesPage  (App shell)   ← containers: wire services to components
                      │
   components:  FilterBar · tables · Pager · ResultCount · StatusViews · FavoriteButton ·
                ProductDetail · NutritionPanel · SharedListBanner · ConfirmDialog   ← inputs and outputs only

   lib/ (pure functions, no Angular, used by services and pages)
```

`lib/` is a pile of plain TypeScript functions: given the same input they return the same output and have no side effects. That makes them trivial to test and easy to explain.

---

## 5. The stack and the project layout

- **Angular 22.2** (CLI), standalone components, zoneless-style app (`provideBrowserGlobalErrorListeners`), the newer file naming (`app.ts`, `product-data-service.ts`).
- **Signals** for all state: `signal`, `computed`, `effect`, `linkedSignal`, `input()`, `output()`, and `toSignal`/`toObservable` where RxJS meets signals.
- **Angular Material 22** with the M3 theme: `mat-table`, `matSort`, `mat-paginator`, `mat-select`, `mat-checkbox`, `mat-slide-toggle`, `mat-toolbar`, `matBadge`, `mat-progress-bar`, `mat-dialog` (Clear all), `MatSnackBar` (the "Link copied" and "Added" messages), and the CDK's `Clipboard` as a fallback for copying. Icons use the Material Symbols font via `MAT_ICON_DEFAULT_OPTIONS`.
- **TypeScript 6**, strict by default (checked with a probe file: implicit `any` and `null` to `number` are both errors).
- **Vitest** (`@angular/build:unit-test`, jsdom) for tests. **Prettier**: print width 100, single quotes.

```
src/app/
├─ models/
│  ├─ product.ts            Product, RawProduct, FavoriteRef, CATEGORIES, guards (isCategory, isProductId)
│  └─ query.ts              ProductQuery, FavoritesQuery, SortState, sort-key lists, page sizes
├─ lib/                     pure functions, each with a .spec.ts beside it
│  ├─ normalize.ts          raw Kroger JSON → Product
│  ├─ filter.ts             filterProducts
│  ├─ sort.ts               sortRows, productSortValue
│  ├─ brands.ts             summarizeBrands, brandSortValue
│  ├─ paginate.ts           paginate
│  ├─ nutrition.ts          nutrition labels for the detail page (serving size, nutrients, units)
│  ├─ raw-values.ts         small readers shared by normalize.ts and nutrition.ts
│  ├─ query-params.ts       parseQuery, serializeQuery (URL ↔ ProductQuery);
│  │                        parseFavoritesQuery, serializeFavoritesQuery (URL ↔ FavoritesQuery)
│  ├─ query-state.ts        applyQueryPatch, hasActiveFilters, clearFilters
│  └─ favorites.ts          parseFav, serializeFav, stored parse/serialize, merge, remove, toggle,
│                           categoriesOf, resolveFavorites
├─ services/
│  ├─ product-data-service.ts   server state
│  ├─ favorites-store.ts        shared app state
│  └─ query-service.ts          URL state
├─ components/              presentational: NavBar, FilterBar, ResultCount, BrandSummaryTable,
│                           ProductTable, Pager, StatusViews, FavoriteButton, ProductDetail,
│                           NutritionPanel, SharedListBanner, ConfirmDialog
├─ pages/                   the containers: products-page, product-detail-page, favorites-page
├─ testing/fixtures.ts      test helpers (makeProduct, makeRawProduct, fake fetch responses)
├─ app.ts / app.html        the shell
├─ app.routes.ts            routes
└─ app.config.ts            providers
docs/
├─ design.md                the design doc: hierarchy, state table, data findings, decisions
├─ walkthrough.md           this file
└─ project-map.html         local interactive diagram (excluded from git via .git/info/exclude)
```

Two config changes worth knowing about: `package.json` has `"dev": "ng serve"` because the spec names `npm run dev`, and `angular.json` has its bundle budgets raised (warn at 1 MB, error at 1.5 MB) because Angular Material pushes the initial bundle to about 870 kB against the default 500 kB warning.

---

## 6. The code, bottom to top

The order below is the order of dependency: each layer uses only the ones above it. It is also a good reading order.

### 6.1 Models: the types everything shares

`models/product.ts` has two shapes of product. `RawProduct` is the JSON as it comes from Kroger, where **only `productId` is required** because every other field is missing or `null` on some product:

```ts
export interface RawProduct {
  productId: string;
  description?: string | null;
  brand?: string | null;
  categories?: string[] | null;
  countryOrigin?: string | null;
  temperature?: { indicator?: string | null } | null;
  items?: { size?: string | null }[] | null;
  ratingsAndReviews?: {
    averageOverallRating?: number | null;
    totalReviewCount?: number | null;
  } | null;
  nutritionInformation?: RawNutritionInfo[] | null;
  images?: RawImage[] | null;
}
```

`Product` is what the rest of the app uses. Every field is already clean, and every derived value is computed once, at load time:

```ts
export interface Product {
  /** `category:id`. The same productId appears in more than one file, so the id alone is not unique. */
  key: string;
  id: string;
  category: Category;
  description: string;
  brand: string | null;
  departments: string[];
  size: string | null;
  /** Null when the product has no reviews (the data stores those as 0). */
  rating: number | null;
  reviewCount: number;
  /** Null when the nutrition data has no calorie value. */
  caloriesPerServing: number | null;
  temperature: Temperature | null;
  countryOrigin: string | null;
  hasNutrition: boolean;
  thumbnailUrl: string | null;
  /** Lower-cased description and brand, built once so searching does not rebuild it per row. */
  searchText: string;
}
```

(This is SLO T1A: interfaces with required and optional fields.)

The categories are a `const` tuple, and the `Category` type is derived from it, so adding a category in one place updates the type everywhere:

```ts
export const CATEGORIES = ['beer', 'bread', /* … */ 'vitamins'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Type guard for anything that arrives from the URL, localStorage, or JSON. */
export const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
```

`isCategory` takes `unknown` on purpose. It is the gate every untrusted value passes through (URL, storage, JSON), and the `value is Category` return type is what lets the compiler treat a checked string as a `Category`. `isProductId` is the same idea: ids are all digits, so `/^\d{1,20}$/` is enough to reject anything else.

`models/query.ts` defines `ProductQuery`, **everything about the products view that lives in the URL**:

```ts
export interface ProductQuery {
  category: Category | 'all';
  search: string;
  brands: string[];
  minRating: number;          // 0 means "any rating"
  temperature: Temperature | 'any';
  hasNutrition: boolean;
  sort: SortState<ProductSortKey> | null;
  brandSort: SortState<BrandSortKey> | null;
  page: number;
  pageSize: number;
}

/** A function, not a constant, so no two callers ever share the same `brands` array. */
export const createDefaultQuery = (): ProductQuery => ({
  category: 'all', search: '', brands: [], minRating: 0, temperature: 'any',
  hasNutrition: false, sort: null, brandSort: null, page: 1, pageSize: DEFAULT_PAGE_SIZE,
});
```

"No sort" is `null`, not a special key like `'none'`. That means a sort state is always either a real column or nothing, with no third case to handle. The sort keys are allow-lists (`PRODUCT_SORT_KEYS`, `BRAND_SORT_KEYS`), which matters in 6.4.

### 6.2 `lib/normalize.ts`: turning messy JSON into clean products

The JSON comes from a server, so every helper tolerates the wrong shape:

```ts
const asArray = <T>(value: unknown): readonly T[] => (Array.isArray(value) ? value : []);

const textOrNull = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

const finiteNumberOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
```

The calories rule from section 2, as code:

```ts
const caloriesFrom = (info: unknown): number | null => {
  const entry = asArray<RawNutritionInfo | null>(info)
    .flatMap((nutrition) => asArray<RawNutrient | null>(nutrition?.nutrients))
    .find(
      (nutrient) => nutrient?.code === 'ENER-' && finiteNumberOrNull(nutrient.quantity) !== null,
    );
  return finiteNumberOrNull(entry?.quantity);
};
```

Read it from the top: take every nutrition entry, flatten all their nutrients into one list, find the first calorie entry that actually has a number, and return that number (or `null` if there wasn't one). `flatMap` handles the "222 products have several nutrition entries" case without a loop.

The rating rule:

```ts
// The data stores "no reviews yet" as a rating of 0. That is unrated, not zero stars.
const reviewCount = Math.floor(finiteNumberOrNull(raw.ratingsAndReviews?.totalReviewCount) ?? 0);
const average = finiteNumberOrNull(raw.ratingsAndReviews?.averageOverallRating);
// …
rating: reviewCount > 0 ? average : null,
```

And the product is stamped with its category and its precomputed search string:

```ts
return {
  key: productKey(category, id),
  id,
  category,
  description,
  brand,
  // …
  caloriesPerServing: caloriesFrom(raw.nutritionInformation),
  hasNutrition: asArray(raw.nutritionInformation).length > 0,
  thumbnailUrl: thumbnailFrom(raw.images),
  searchText: `${description} ${brand ?? ''}`.toLowerCase(),
};
```

`searchText` is the performance decision hiding in this function. Searching 3,511 products on every keystroke would otherwise lower-case and concatenate 3,511 pairs of strings each time. Done once at load, filtering is just `includes`.

`parseCategoryFile` wraps a whole file. It **throws** if the file isn't `{ data: [...] }` (so the service can show its error state) but **skips** individual entries with no `productId` (so one bad entry doesn't lose a whole category):

```ts
export const parseCategoryFile = (json: unknown, category: Category): Product[] => {
  const data = isRecord(json) ? json['data'] : undefined;
  if (!Array.isArray(data)) {
    throw new Error(`The ${category} data file is not in the expected format.`);
  }
  return data.filter(hasProductId).map((raw) => normalizeProduct(raw, category));
};
```

(Here is `filter` then `map` in a pipeline, the J4A SLO: map, filter, reduce.)

### 6.3 `lib/`: filter, sort, brands, paginate

**Filter** is one pass over the products, with the work that doesn't depend on the product done once, before the loop:

```ts
export const filterProducts = (products: readonly Product[], query: ProductQuery): Product[] => {
  const terms = query.search.toLowerCase().split(/\s+/).filter(Boolean);
  const brands = new Set(query.brands);

  return products.filter(
    (product) =>
      (query.category === 'all' || product.category === query.category) &&
      terms.every((term) => product.searchText.includes(term)) &&
      (brands.size === 0 || brands.has(brandLabel(product))) &&
      (query.minRating === 0 || (product.rating !== null && product.rating >= query.minRating)) &&
      (query.temperature === 'any' || product.temperature === query.temperature) &&
      (!query.hasNutrition || product.hasNutrition),
  );
};
```

Each line is a filter that is "off" in its default state, so the `||` short-circuits when the filter isn't active. (That is the J5A SLO: short-circuiting.) Note `minRating` excludes unrated products, since `null >= 4` isn't meaningful. And the search is **a substring match where every word must match**, so `cola` also finds "Chocolate"; see section 11.

**Sort** uses the decorate-sort-undecorate pattern. Reading a product's sort value inside the comparator would run tens of thousands of times for a few thousand rows, so the values are read once up front:

```ts
export const sortRows = <T, K extends string>(
  rows: readonly T[],
  sort: SortState<K> | null,
  getValue: (row: T, key: K) => SortValue,
): T[] => {
  if (sort === null) {
    return [...rows];
  }
  const sign = sort.direction === 'asc' ? 1 : -1;
  const decorated = rows.map((row) => ({ row, value: getValue(row, sort.key) }));

  decorated.sort((a, b) => {
    if (!hasValue(a.value)) {
      return hasValue(b.value) ? 1 : 0;
    }
    if (!hasValue(b.value)) {
      return -1;
    }
    return sign * compareValues(a.value, b.value);
  });

  return decorated.map(({ row }) => row);
};
```

The two early returns are the "missing values last, in both directions" rule: they're checked *before* the direction `sign` is applied, so reversing the sort never moves the missing rows to the top. Text compares with an `Intl.Collator` set to `numeric: true`, so "2 liter" sorts before "12 oz". It is generic (`<T, K>`), so the same function sorts products and brand rows.

**Brand summary** is a `reduce` into a `Map`:

```ts
export const summarizeBrands = (products: readonly Product[]): BrandSummaryRow[] => {
  const totalsByBrand = products.reduce((totals, product) => {
    const label = brandLabel(product);
    const entry = totals.get(label) ?? { count: 0, ratingSum: 0, ratedCount: 0 };
    entry.count += 1;
    if (product.rating !== null) {
      entry.ratingSum += product.rating;
      entry.ratedCount += 1;
    }
    return totals.set(label, entry);
  }, new Map<string, Totals>());

  return [...totalsByBrand]
    .map(([brand, { count, ratingSum, ratedCount }]) => ({
      brand,
      count,
      averageRating: ratedCount > 0 ? ratingSum / ratedCount : null,
    }))
    .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
};
```

The average rating is over *rated* products only, so a brand whose products are all unrated gets `null`, not a misleading 0.

**Paginate** clamps instead of failing, so `?page=999` typed into the URL shows the last real page rather than an empty table:

```ts
export const paginate = <T>(rows: readonly T[], page: number, pageSize: number): Page<T> => {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(pageCount, Math.max(1, Math.floor(page) || 1));
  const start = (current - 1) * size;

  return { rows: rows.slice(start, start + size), page: current, pageCount, total: rows.length };
};
```

The measured cost of the whole filter, sort, brand summary and paginate pipeline over all 3,511 products is about **2 ms** (a sort alone is about 7 ms), so nothing here needs debouncing or virtual scrolling.

### 6.4 `lib/query-params.ts`: the URL is untrusted input

`parseQuery` turns the query string into a `ProductQuery`. Its contract: **it never throws, and any value that is missing, malformed or hostile falls back to its default.**

```ts
export const parseQuery = (params: ParamReader): ProductQuery => {
  const defaults = createDefaultQuery();
  const category = params.get('cat');
  const pageSize = parseWholeNumber(params.get('size'), DEFAULT_PAGE_SIZE, Number.MAX_SAFE_INTEGER);

  return {
    category: isCategory(category) ? category : defaults.category,
    search: cleanText(params.get('q')),
    brands: [...new Set(params.getAll('brand').map(cleanText).filter(Boolean))].slice(0, MAX_BRANDS),
    minRating: parseRating(params.get('minRating')),
    temperature: parseTemperature(params.get('temp')),
    hasNutrition: params.get('nutrition') === '1',
    sort: parseSort<ProductSortKey>(params.get('sort'), params.get('dir'), PRODUCT_SORT_KEYS),
    brandSort: parseSort<BrandSortKey>(params.get('bsort'), params.get('bdir'), BRAND_SORT_KEYS),
    page: Math.max(1, parseWholeNumber(params.get('page'), 1, MAX_PAGE)),
    pageSize: PAGE_SIZES.find((allowed) => allowed === pageSize) ?? DEFAULT_PAGE_SIZE,
  };
};
```

The individual defenses:

```ts
/** Accepts only plain digits, so "-5", "1e9", "1.5" and " 3" all fall back to the default. */
const parseWholeNumber = (value: string | null, fallback: number, max: number): number =>
  value !== null && /^\d{1,9}$/.test(value) ? Math.min(max, Number(value)) : fallback;

/** Only keys on the allow-list count, so the URL can never name an arbitrary property. */
const parseSort = <K extends string>(keyParam, directionParam, allowed: readonly K[]) => {
  const key = allowed.find((candidate) => candidate === keyParam);
  return key === undefined ? null : { key, direction: directionParam === 'desc' ? 'desc' : 'asc' };
};
```

Why each one matters:

- **Digits-only numbers.** `Number("-5")`, `Number("1e9")` and `Number("")` all produce surprising values. A regex gate means "is this plain digits?" has one answer.
- **Allow-list sort keys.** `sort=__proto__` can't reach an object property because the key is *looked up in a fixed list*, not used to index anything. The value returned is the list's own string, not the URL's.
- **Text capped at 100 characters, at most 25 brands.** A 10,000-character `q` can't make the page slow.
- **Page size restricted to 10, 25, 50 or 100.** `size=0` or `size=1000000` becomes 25.
- **`ParamReader`** is a two-method interface (`get`, `getAll`) that Angular's `ParamMap` and the browser's `URLSearchParams` both satisfy, so these functions don't depend on the framework and are tested with plain `URLSearchParams`.

`serializeQuery` is the inverse. It **leaves out values that equal the default**, so shared links stay short (`/products`, not `/products?cat=all&page=1&size=25…`), and parsing the result gives back the same query:

```ts
if (query.category !== 'all') params['cat'] = query.category;
if (query.search !== '') params['q'] = query.search;
if (query.brands.length > 0) params['brand'] = [...query.brands];
// …
if (query.page > 1) params['page'] = String(query.page);
if (query.pageSize !== DEFAULT_PAGE_SIZE) params['size'] = String(query.pageSize);
```

The parameter table, for reference:

| Parameter | Meaning | Default (left out of the URL) |
|---|---|---|
| `cat` | One of the 13 categories | all |
| `q` | Search text, matched against description and brand | empty |
| `brand` | Repeated once per selected brand | none |
| `minRating` | 0 to 5 | 0 (any) |
| `temp` | `ambient`, `refrigerated` or `frozen` | any |
| `nutrition` | `1` for only products with nutrition info | off |
| `sort`, `dir` | Product table column and `asc` / `desc` | no sort |
| `bsort`, `bdir` | Brand table column and direction | no sort |
| `page`, `size` | Page number and rows per page | 1, 25 |

### 6.5 `lib/query-state.ts`: changing the query

```ts
export const applyQueryPatch = (query: ProductQuery, patch: Partial<ProductQuery>): ProductQuery => ({
  ...query,
  ...patch,
  page: patch.page ?? 1,
});
```

One line holds a real UX rule: **any change sends you back to page 1**, because page 7 may not exist under the new filter. Only the paginator passes an explicit `page`, so only it keeps its own value. (A mutation test confirmed it: removing `page: patch.page ?? 1` made the tests fail.)

`clearFilters` resets every filter but keeps how you chose to sort and how many rows per page:

```ts
export const clearFilters = (query: ProductQuery): ProductQuery => ({
  ...createDefaultQuery(),
  sort: query.sort,
  brandSort: query.brandSort,
  pageSize: query.pageSize,
});
```

### 6.6 `lib/favorites.ts`: parsing shared links and saved data

Both the shared URL and localStorage are untrusted, so both go through validating parsers.

`parseFav` reads `fav=soda:<id>,<id>;chips:<id>`. Its return type carries a subtle distinction: `null` means "no shared link", while an array (possibly empty) means "a shared link, with this much usable in it". Bad groups and ids are dropped **one by one**, not by rejecting the whole link:

```ts
export const parseFav = (raw: string | null): FavoriteRef[] | null => {
  if (raw === null) return null;
  if (raw.length > MAX_SHARED_PARAM_LENGTH) return [];

  const refs = raw.split(';').flatMap((group): FavoriteRef[] => {
    const [category, ids, ...extra] = group.split(':');
    if (!isCategory(category) || ids === undefined || extra.length > 0) {
      return [];
    }
    return ids.split(',').filter(isProductId).map((id) => ({ category, id }));
  });

  return dedupe(refs).slice(0, MAX_SHARED_FAVORITES);
};
```

The other functions are small and pure: `serializeFav` (a `reduce` that groups ids by category), `mergeFavorites` (existing first, then incoming, de-duplicated), `removeFavorite`, and `toggleFavorite`:

```ts
export const toggleFavorite = (list: readonly FavoriteRef[], ref: FavoriteRef): FavoriteRef[] => {
  const key = productKey(ref.category, ref.id);
  const present = list.some((item) => productKey(item.category, item.id) === key);
  return present
    ? list.filter((item) => productKey(item.category, item.id) !== key)
    : [...list, { category: ref.category, id: ref.id }];
};
```

They return **new arrays** and never mutate their input. That is what lets a signal notice a change (a signal compares by reference).

Two more functions serve the favorites page. `categoriesOf` lists the categories a list needs (`[...new Set(...)]` keeps the first-seen order and drops repeats). `resolveFavorites` matches references to products with a `reduce`, and its lookup function answers in three ways on purpose:

```ts
/**
 * Turns favorites into products. `find` returns the product, `undefined` when its category has
 * not loaded yet (so it can neither be shown nor called missing), or null when the category
 * loaded and the product is not in it.
 */
export const resolveFavorites = <P>(
  refs: readonly FavoriteRef[],
  find: (ref: FavoriteRef) => P | null | undefined,
): ResolvedFavorites<P> =>
  refs.reduce<ResolvedFavorites<P>>(
    (resolved, ref) => {
      const product = find(ref);
      if (product === null) {
        resolved.unavailable.push(ref);
      } else if (product !== undefined) {
        resolved.products.push(product);
      }
      return resolved;
    },
    { products: [], unavailable: [] },
  );
```

`null` and `undefined` mean different things here. `null` is "I looked, and it's not there". `undefined` is "I can't look yet". Without that difference, every favorite would flash as "could not be found" while its file was still downloading. The function is generic (`<P>`), so its tests use plain strings instead of building whole products.

The favorites page's own URL is read by `parseFavoritesQuery` in `lib/query-params.ts`. It reuses the same private helpers as `parseQuery` (the sort allow-list, digits-only page numbers, the allowed page sizes) and hands `fav` to `parseFav`, so there is still exactly one place that decides what a valid shared link is.

### 6.7 `ProductDataService`: server state

Each category file has a life: not asked for, in flight, done, or failed. The service holds all 13 in one signal:

```ts
export type LoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface CategoryState {
  status: LoadStatus;
  products: readonly Product[];
  error: string | null;   // a message fit to show the user; null unless status is "error"
}
```

The other values are `computed` from that one signal, so they can never disagree with it:

```ts
@Injectable({ providedIn: 'root' })
export class ProductDataService {
  private readonly stateByCategory = signal<States>(initialStates());
  private readonly inFlight = new Map<Category, Promise<void>>();

  readonly states = this.stateByCategory.asReadonly();

  readonly allProducts = computed<readonly Product[]>(() =>
    CATEGORIES.flatMap((category) => this.stateByCategory()[category].products),
  );
  readonly loadedCount = computed(
    () => CATEGORIES.filter((c) => this.stateByCategory()[c].status === 'loaded').length,
  );
  readonly failedCategories = computed(() =>
    CATEGORIES.filter((c) => this.stateByCategory()[c].status === 'error'),
  );
  readonly errors = computed(() =>
    this.failedCategories().flatMap((c) => this.stateByCategory()[c].error ?? []),
  );
  // …
}
```

`states` is exposed through `.asReadonly()`: other code can read the signal but only the service can write it. That is what "owns" the state means.

The state map is written out in full (`beer: idleState(), bread: idleState(), …`) instead of built with `Object.fromEntries`. A generated object needed an `as` cast, which hides mistakes, while the explicit one makes the compiler complain if a category is ever added without a state.

**Loading** is where it gets interesting. `loadCategory` does three things: skip if already loaded, share a request that is already in flight, otherwise start one:

```ts
loadCategory(category: Category): Promise<void> {
  if (this.stateByCategory()[category].status === 'loaded') {
    return Promise.resolve();
  }
  const pending = this.inFlight.get(category);
  if (pending !== undefined) {
    return pending;
  }
  const request = this.fetchCategory(category).finally(() => this.inFlight.delete(category));
  this.inFlight.set(category, request);
  return request;
}
```

The `inFlight` map is why two callers asking for `soda` at once cause **one** fetch, and why calling it again after a failure **retries** (the failed entry was removed in `finally`, and `'error'` isn't `'loaded'`). The promise it returns **never rejects**: failure shows up in the category's state instead.

```ts
private async fetchCategory(category: Category): Promise<void> {
  this.patch(category, { status: 'loading', error: null });
  try {
    const response = await fetch(`${DATA_BASE_URL}/${category}.json`);
    if (!response.ok) {
      throw new Error(`the server answered ${response.status}`);
    }
    const products = parseCategoryFile(await response.json(), category);
    this.patch(category, { status: 'loaded', products, error: null });
  } catch (error) {
    this.patch(category, { status: 'error', products: [], error: describeFailure(category, error) });
  }
}
```

This is the AJ2A SLO (promises and handling rejects) in one function: `fetch` only rejects on a network failure, so a 503 has to be turned into an error by hand with `response.ok`; and everything that can go wrong (network, status, bad JSON, wrong shape) lands in one `catch` that becomes a message like *"Couldn't load soda: the server answered 503."*

`patch` writes one category's state without touching the others, always building a **new** object so the signal sees a change:

```ts
private patch(category: Category, changes: Partial<CategoryState>): void {
  this.stateByCategory.update((states) => ({
    ...states,
    [category]: { ...states[category], ...changes },
  }));
}
```

**`lookup(id, categoryHint)`** is what the product detail page uses. A product's URL, `/product/<id>`, doesn't say which file holds it, and the same id can exist in two files. So the lookup tries an optional `?cat=` hint first (which loads only that file), and falls back to loading all 13 and searching them:

```ts
async lookup(id: string, categoryHint?: string | null): Promise<ProductLookup> {
  if (!isProductId(id)) {
    return { product: null, complete: true };      // rejected without loading anything
  }
  if (isCategory(categoryHint)) {
    await this.loadCategory(categoryHint);
    const hinted = this.findInCategory(categoryHint, id);
    if (hinted !== undefined) {
      return { product: hinted, complete: true };
    }
  }
  await this.loadAll();
  const product =
    CATEGORIES.map((category) => this.findInCategory(category, id)).find(
      (candidate) => candidate !== undefined,
    ) ?? null;
  return { product, complete: product !== null || this.failedCategories().length === 0 };
}
```

`complete` is the careful part: a "not found" result is only trustworthy if every file loaded. If some failed, the page should say "couldn't check everything", not "this product doesn't exist". This is the decision recorded as "optional `?cat=` hint, fall back to loading all categories".

**`loadCategories` and `findFavorite`** are what the favorites page uses. A favorite already knows its category, so the page asks only for those files. Lookups go through a `Map` built once per file arrival, instead of scanning a file for every favorite:

```ts
/** Every loaded product by `category:id`, built once per file arrival rather than per lookup. */
private readonly byKey = computed(
  () => new Map(this.allProducts().map((product) => [product.key, product])),
);

findFavorite({ category, id }: FavoriteRef): Product | null | undefined {
  if (this.stateByCategory()[category].status !== 'loaded') {
    return undefined;
  }
  return this.byKey().get(productKey(category, id)) ?? null;
}
```

Because `findFavorite` reads two signals, a `computed` that calls it re-runs when a file arrives. That is how favorites rows appear on their own as files load, with no code that says "now redraw".

### 6.8 `FavoritesStore`: shared app state

```ts
@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly items = signal<readonly FavoriteRef[]>(readStored());

  readonly favorites = this.items.asReadonly();
  readonly count = computed(() => this.items().length);

  /** `category:id` keys, so each row can ask "am I a favorite?" without scanning the list. */
  readonly keys = computed(
    () => new Set(this.items().map(({ category, id }) => productKey(category, id))),
  );

  constructor() {
    // Save whenever the list changes.
    effect(() => writeStored(this.items()));
  }

  toggle(ref: FavoriteRef): void {
    this.items.update((list) => toggleFavorite(list, ref));
  }
  remove(ref: FavoriteRef): void { this.items.update((list) => removeFavorite(list, ref)); }
  addAll(refs: readonly FavoriteRef[]): void { this.items.update((list) => mergeFavorites(list, refs)); }
  clear(): void { this.items.set([]); }
}
```

Three things to see:

1. **One signal is the whole truth.** `count` and `keys` are `computed` from it, so the badge and every heart update from that one change. Nobody calls anyone.
2. **The `Set` of keys is a performance choice.** Each of the 25 visible rows asks "am I a favorite?". `Set.has` is a lookup; scanning an array would be 25 scans per change.
3. **The `effect` is the persistence.** It reads `items()`, so Angular re-runs it whenever the list changes, and it writes to localStorage. Nothing else writes to storage.

Reading and writing localStorage is wrapped, because storage can be missing or throw (private browsing, blocked storage, full):

```ts
const readStored = (): FavoriteRef[] => {
  try {
    return parseStoredFavorites(localStorage.getItem(FAVORITES_STORAGE_KEY));
  } catch {
    return [];
  }
};

const writeStored = (favorites: readonly FavoriteRef[]): void => {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, serializeStoredFavorites(favorites));
  } catch {
    // The favorites still work for this session; they just will not survive a reload.
  }
};
```

The storage key is `grocery-catalog:favorites` and the stored form is plain JSON, for example:

```json
[{"category":"beer","id":"0007800005216"},{"category":"beer","id":"0004900003012"}]
```

(That is the real value seen in the browser during the check. This is the P5 SLO, localStorage across sessions.)

### 6.9 `QueryService`: URL state

This is the shortest and most important service. It's the **only** code that reads or writes the products URL.

```ts
@Injectable({ providedIn: 'root' })
export class QueryService {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  readonly query = computed(() => parseQuery(this.params()), { equal: sameQuery });

  update(patch: Partial<ProductQuery>): Promise<boolean> {
    return this.navigateTo(applyQueryPatch(this.query(), patch));
  }

  clearAllFilters(): Promise<boolean> {
    return this.navigateTo(clearFilters(this.query()));
  }

  private navigateTo(query: ProductQuery) {
    const url = this.router.parseUrl(this.router.url);
    url.queryParams = serializeQuery(query);
    return this.router.navigateByUrl(url);
  }
}
```

How it works, in order:

- `route.queryParamMap` is an RxJS **Observable** that emits whenever the URL's query string changes (including on Back and Forward). `toSignal` converts it to a signal, with an `initialValue` so the signal has a value on the very first read.
- `query` is a `computed` that runs `parseQuery` on those params. So **the query signal is never set by hand**. It is always "the URL, parsed". That one fact is why Back, Forward, reload and shared links all work with no extra code.
- `{ equal: sameQuery }` gives `computed` a custom equality check. Without it, every navigation produces a new `ProductQuery` object even when nothing changed, which would re-run everything downstream. With it, an unchanged query keeps its identity and nothing re-runs.
- `update` reads the current query, applies the patch, and **navigates**. It does not set the signal. The router updates the URL, the URL emits, `toSignal` updates, `computed` re-parses. The data flows in a loop through the URL, not around it.
- `navigateTo` keeps the current path and replaces only the query params, so it works for whatever page it is on.

### 6.10 Routes, config and the shell

```ts
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'products' },
  { path: 'products', component: ProductsPage, title: 'Products | Grocery Catalog' },
  { path: 'product/:id', component: ProductDetailPage, title: 'Product | Grocery Catalog' },
  { path: 'favs', component: FavoritesPage, title: 'Favorites | Grocery Catalog' },
  { path: '**', redirectTo: 'products' },
];
```

The wildcard sends anything unknown, including hand-typed paths, to `/products` (query parameters survive a redirect, so a mistyped path keeps its filters). The `App` shell is deliberately tiny:

```ts
@Component({
  imports: [RouterOutlet, NavBar],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  protected readonly favorites = inject(FavoritesStore);
}
```

```html
<app-nav-bar [favCount]="favorites.count()" />
<main class="content"><router-outlet /></main>
```

It is a container because it reads a store; `NavBar` stays a plain presentational component that shows a number it was handed.

### 6.11 `ProductsPage`: the container where everything meets

This is the most important file in the project. It is the **only** thing standing between the services and the components. It reads three sources, works everything out with `computed`, passes results down as inputs, and turns the components' events into service calls.

**It reads:**

```ts
private readonly queryService = inject(QueryService);
private readonly data = inject(ProductDataService);
private readonly favorites = inject(FavoritesStore);

protected readonly query = this.queryService.query;
protected readonly favoriteKeys = this.favorites.keys;
```

**It derives**, as a chain of `computed` signals. Each step depends on the one before, and Angular only re-runs the steps whose inputs actually changed:

```ts
private readonly category = computed(() => this.query().category);

protected readonly scope = computed(() => this.data.productsFor(this.category()));

protected readonly matching = computed(() => filterProducts(this.scope(), this.query()));

private readonly sorted = computed(() =>
  sortRows(this.matching(), this.query().sort, productSortValue),
);

protected readonly page = computed(() =>
  paginate(this.sorted(), this.query().page, this.query().pageSize),
);
```

So: **scope** (what's loaded for this category) → **matching** (after filters) → **sorted** → **page** (the 25 rows to show). Changing the page number re-runs only `page`. Changing the search re-runs `matching` onward, and so on.

**The brand summary has a subtle rule.** It follows every filter *except* the brand filter:

```ts
protected readonly brandRows = computed(() =>
  sortRows(
    summarizeBrands(filterProducts(this.scope(), { ...this.query(), brands: [] })),
    this.query().brandSort,
    brandSortValue,
  ),
);
```

If it did follow the brand filter, ticking "Hershey's" would shrink the brand table to one row, and you could never tick a second brand. Passing `{ ...query, brands: [] }` filters by everything else (search, rating, …) while leaving brands out. The product table, by contrast, *is* filtered by the chosen brands.

**It decides what to show.** A small state machine turns "how much has loaded" into one of four views:

```ts
protected readonly settled = computed(() => {
  const states = this.data.states();
  const category = this.category();
  const needed = category === 'all' ? CATEGORIES : [category];
  return needed.every((name) => states[name].status === 'loaded' || states[name].status === 'error');
});

protected readonly view = computed<View>(() => {
  if (!this.settled()) {
    return this.matching().length === 0 ? 'loading' : 'results';
  }
  if (this.scope().length === 0) {
    return 'error';
  }
  return this.matching().length === 0 ? 'empty' : 'results';
});
```

Read it like a decision list: *not everything has arrived yet?* Show the loading view, **unless** some rows already match, in which case show them (rows appear as each category arrives). *Everything settled but nothing loaded?* That's an error. *Loaded but no matches?* Empty. Otherwise results. The template uses this in an `@switch`.

**It loads data with an effect:**

```ts
constructor() {
  // Load whatever the URL's category needs. Files already loaded are not fetched again.
  effect(() => {
    void this.data.load(this.category());
  });
}
```

The effect reads `category()`, so it re-runs when the category changes. Because `loadCategory` skips loaded files and shares in-flight requests, re-running it is free.

**It turns events into service calls.** Every handler is one line, because the page's job is to translate, not to decide:

```ts
protected onQueryChange(patch: Partial<ProductQuery>): void { void this.queryService.update(patch); }
protected onSort(sort: SortState<ProductSortKey> | null): void { void this.queryService.update({ sort }); }
protected onPageChange(change: PageChange): void { void this.queryService.update(change); }
protected onFavoriteToggle(product: Product): void { this.favorites.toggle(product); }
protected onClearFilters(): void { void this.queryService.clearAllFilters(); }
protected onRetry(): void { void this.data.retryFailed(); }

/** Ticking a brand in the summary adds it to the brand filter; unticking removes it. */
protected onBrandToggle(brand: string): void {
  const brands = this.query().brands;
  void this.queryService.update({
    brands: brands.includes(brand) ? brands.filter((name) => name !== brand) : [...brands, brand],
  });
}
```

**The template** is the wiring diagram in code form: every `[input]` is a signal going down, every `(output)` is an event coming up.

```html
<app-product-table
  [rows]="page().rows"
  [sort]="query().sort"
  [favoriteKeys]="favoriteKeys()"
  (sortChange)="onSort($event)"
  (favoriteToggle)="onFavoriteToggle($event)"
/>
<app-pager
  [page]="page().page"
  [pageSize]="query().pageSize"
  [total]="page().total"
  (pageChange)="onPageChange($event)"
/>
```

### 6.12 `ProductDetailPage`: one product, from a URL alone

`/product/:id` can be opened cold, from a link, with nothing loaded. The page reads the id and the optional `?cat=` hint from the route and hands both to `ProductDataService.lookup`, through Angular's `resource()`:

```ts
private readonly lookup = resource({
  params: () => ({ id: this.id(), hint: this.categoryHint() }),
  loader: ({ params }) => this.data.lookup(params.id, params.hint),
});
```

`resource()` turns an async function into signals: `isLoading()`, `hasValue()`, `value()`. It re-runs when its `params` change, and it drops the answer from an older request, so a slow lookup for the previous product can never overwrite the current one. The page's `view` is a `computed` over those signals (`loading`, `found`, `notFound`, `error`); "not found" is only shown when the lookup says every file loaded (`complete`), otherwise it is an error with Retry. `ProductDetail` shows the product and the same `FavoriteButton`, and `NutritionPanel` shows each nutrition label, leaving out nutrient lines that have no value and saying so.

### 6.13 `FavoritesPage`: two lists, one page

The favorites page shows one of two lists. With no `fav` in the URL, it is your own list from `FavoritesStore`. With `?fav=...`, it is someone else's list from the link, read-only. One line decides which:

```ts
/** The list being shown: the one from a shared link, or the visitor's own. */
private readonly refs = computed(() => this.query().shared ?? this.favorites.favorites());
```

`??` (nullish coalescing) picks the shared list whenever `parseFav` returned an array, even an empty one, and falls back to your own list only when `fav` is absent. That is why `parseFav` returns `null` for "no link" and `[]` for "a link with nothing usable": `fav=` with junk in it shows an empty shared list instead of silently showing your own.

Everything else is a chain of `computed`s, the same shape as `ProductsPage`:

```ts
private readonly neededCategories = computed(() => categoriesOf(this.refs()), {
  equal: sameCategories,
});
private readonly resolved = computed(() =>
  resolveFavorites(this.refs(), (ref) => this.data.findFavorite(ref)),
);
protected readonly products = computed(() => this.resolved().products);
private readonly sorted = computed(() =>
  sortRows(this.products(), this.query().sort, productSortValue),
);
protected readonly page = computed(() =>
  paginate(this.sorted(), this.query().page, this.query().pageSize),
);

/** How many shown products the visitor has not saved yet; "Add all" would add these. */
protected readonly newCount = computed(
  () => this.products().filter((product) => !this.favoriteKeys().has(product.key)).length,
);
```

and one `effect` that loads the files the list needs:

```ts
effect(() => {
  void this.data.loadCategories(this.neededCategories());
});
```

The `equal: sameCategories` option matters here. Removing a favorite changes `refs`, which re-runs `neededCategories`; without the equality check that would hand the effect a new array and make it run again for nothing. With it, the effect only runs when the set of categories really changes.

**The handlers.** Each one is short and turns a component's event into a store call or a navigation:

```ts
protected onRemove(product: Product): void {
  this.favorites.remove(product);
}

/** Merges the shared list into the visitor's own: nothing they had is lost or repeated. */
protected onAddAll(): void {
  const added = this.newCount();
  this.favorites.addAll(this.products().map(toRef));
  this.snackBar.open(`Added ${added} ${added === 1 ? 'product' : 'products'} to your favorites.`, …);
}
```

`toRef` destructures a product down to `{ category, id }`, so a whole `Product` is never stored as a favorite. "Add all" passes only `products()`, the entries that were found, so a dead id in someone's link never ends up in your list.

**Clear all** opens a Material dialog and acts only on a confirmed answer. `ConfirmDialog` closes with `true` or `false`, and with `undefined` if dismissed with Escape, so the check is `=== true`:

```ts
this.dialog
  .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
  .afterClosed()
  .subscribe((confirmed) => {
    if (confirmed === true) {
      this.favorites.clear();
    }
  });
```

**Copy link** is the page's one `async` method, and the place where a promise rejection is handled on purpose (AJ2A):

```ts
protected async onCopyLink(): Promise<void> {
  try {
    await this.copyText(this.shareLink());
    this.snackBar.open('Link copied. Anyone with it can see this list.', …);
  } catch {
    this.snackBar
      .open("Couldn't copy the link.", 'Open it', …)
      .onAction()
      .subscribe(() => void this.router.navigateByUrl(this.shareUrlTree()));
  }
}

private copyText(text: string): Promise<void> {
  const fallback = (): Promise<void> =>
    this.clipboard.copy(text) ? Promise.resolve() : Promise.reject(new Error('Copy failed'));
  const api = this.document.defaultView?.navigator.clipboard;
  return api ? api.writeText(text).catch(fallback) : fallback();
}
```

`navigator.clipboard.writeText` returns a promise that rejects when the page may not write to the clipboard (for example over plain http from another computer). `.catch(fallback)` tries the CDK's older copy method instead; if that fails too, the promise rejects, `await` throws, and the `catch` block offers to open the link so it can be copied from the address bar. The link itself is built with `router.createUrlTree`, so its encoding is exactly what the router reads back.

**Sorting and paging** write the URL, like the products page, but with `serializeFavoritesQuery` so the `fav` list is kept:

```ts
private navigate(query: FavoritesQuery): Promise<boolean> {
  return this.router.navigate([], { relativeTo: this.route, queryParams: serializeFavoritesQuery(query) });
}
```

**The template** shows the two modes side by side. The banner appears only for a shared list, and the same `ProductTable` gets `[removable]="!isShared()"`: remove buttons in your own list, hearts (which show and change *your* favorites) in someone else's.

```html
@if (isShared()) {
  <app-shared-list-banner
    [total]="products().length"
    [unavailable]="unavailableCount()"
    [newCount]="newCount()"
    (addAll)="onAddAll()"
    (showMine)="onShowMine()"
  />
}
…
<app-product-table
  [rows]="page().rows"
  [sort]="query().sort"
  [favoriteKeys]="favoriteKeys()"
  [removable]="!isShared()"
  (sortChange)="onSort($event)"
  (remove)="onRemove($event)"
  (favoriteToggle)="onFavoriteToggle($event)"
  (open)="onOpen($event)"
/>
```

---

## 7. The components

Every component below has the same shape: `input()`s, `output()`s, no injected services. They differ in what they render. (`ConfirmDialog` injects `MAT_DIALOG_DATA`, but that is the data its opener handed it, not a service.)

### FilterBar: local state versus URL state

The search box is the clearest example of the difference between local and URL state. If every keystroke wrote to the URL, typing "cola" would create four history entries and re-filter 3,511 products four times. So the typed text is **local**, and only the settled value goes to the URL:

```ts
const SEARCH_DELAY_MS = 300;

/** The search text as typed. Resets to the URL's value whenever that changes (Back, "Clear filters"). */
protected readonly searchText = linkedSignal(() => this.query().search);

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
```

Read the pipeline top to bottom:

- `linkedSignal` is a signal you can `set` like a normal one (when the user types), but that **resets itself** whenever the thing it's linked to (`query().search`) changes. So Back or "Clear filters" automatically empties the search box, with no code written for it.
- `toObservable` turns the signal into a stream, so RxJS's `debounceTime` can wait for 300 ms of silence.
- `trim()` so trailing spaces don't count.
- `filter(text !== query().search)` is the guard that stops a loop: when the URL changes to match what was typed, the `linkedSignal` updates to the same text, the stream fires, and this filter says "that's already what the URL has", so nothing is emitted.
- `takeUntilDestroyed()` cleans the subscription up when the component goes away.

The other filters (category, brand multi-select, minimum rating, temperature, nutrition toggle) are `mat-select`s and a `mat-slide-toggle` that emit `queryChange` with a partial query on each change. The component never sees the URL.

### ProductTable: Material's sort, translated

`matSort` is Material's own sort directive: it draws the arrow, sets `aria-sort`, and cycles ascending, descending, off. The table's only job is to translate Material's event into the app's own `SortState | null`:

```ts
protected onSort(event: Sort): void {
  const key = PRODUCT_SORT_KEYS.find((candidate) => candidate === event.active);
  this.sortChange.emit(key && event.direction ? { key, direction: event.direction } : null);
}
```

```html
<table
  mat-table
  matSort
  [dataSource]="rows()"
  [trackBy]="trackByKey"
  [matSortActive]="sort()?.key ?? ''"
  [matSortDirection]="sort()?.direction ?? ''"
  (matSortChange)="onSort($event)"
>
```

Two details:

- `[matSortActive]` and `[matSortDirection]` feed the sort *back in* from the URL. That is the loop: the table shows whatever the URL says, and only reports clicks.
- `[trackBy]="trackByKey"` identifies rows by `category:id`, not by position or by id alone. Without it, the 70 ids that exist in two categories could be confused with each other when the rows change.

**The `removable` mode.** The favorites page needed the same table with a remove button instead of a heart. Rather than copy eight columns into a `FavoritesTable`, `ProductTable` got one input and one output, and its column list became a `computed`:

```ts
readonly removable = input(false);
readonly remove = output<Product>();

protected readonly columns = computed(() => [
  this.removable() ? 'remove' : 'favorite',
  'thumbnail',
  'description',
  // …
]);
```

The table still doesn't know what "remove" means; it reports which row was clicked, and `FavoritesPage` decides.

An earlier plan was a custom `SortHeader` component shared by all tables. It was dropped for `matSort`, which already does the job and is accessible out of the box. Missing values display as a dash with a ternary in the template: `{{ row.rating === null ? '—' : (row.rating | number: '1.1-1') }}`.

### BrandSummaryTable

The same pattern as `ProductTable`: rows in, a checkbox per brand, `(brandToggle)` and `(sortChange)` out. `selected` comes in as an array and is turned into a `Set` with `computed` so each checkbox can ask `selectedBrands().has(row.brand)` cheaply. It was found in the browser check to be 53 px wider than its column, which clipped "Avg rating"; the fix was trimming Material's 16 px cell padding to 8 px and widening the sidebar column to 380 px.

### FavoriteButton: the reusable one

```ts
export class FavoriteButton {
  readonly isFavorite = input.required<boolean>();
  /** What the heart is for, used in the screen-reader label: "Add Cola to favorites". */
  readonly subject = input('this product');
  readonly toggle = output<void>();

  protected readonly label = computed(() =>
    this.isFavorite() ? `Remove ${this.subject()} from favorites` : `Add ${this.subject()} to favorites`,
  );
}
```

This is the assignment's own example of a reusable component. It takes a boolean and reports a click. Notice that **it does not change its own state when clicked**: `toggle.emit()` goes up, the store changes, a new `isFavorite` comes down. A test checks exactly that: click it, and `aria-pressed` is still `false` until the parent says otherwise.

### The small ones

- **NavBar**: `favCount` in; `routerLink` for navigation; `matBadge` for the count, hidden when 0; `aria-label` "Favorites, 2 saved" so the badge isn't the only information.
- **ResultCount**: `[shown, total, loading]` in; renders "Showing 52 of 3,511 products" with thousands separators, and "· still loading more" while files arrive.
- **Pager**: wraps `mat-paginator`, converting Material's 0-based `pageIndex` to the URL's 1-based `page` and back.
- **StatusViews**: one component for every stand-in state (`kind` is `loading`, `error`, `empty`, `notFound` or `noFavorites`). The error view has **Retry**, the empty view has **Clear filters**, the no-favorites view has **Browse products** (reported as `(browse)`; the page decides where it goes). Errors use `role="alert"` so a screen reader announces them.
- **ProductDetail** and **NutritionPanel**: the detail page's body. `ProductDetail` takes `[product, isFavorite]` and reports `(favoriteToggle)`; `NutritionPanel` takes the labels and the ingredients.

### SharedListBanner

The notice above a shared list. It is given **counts, not lists**: `total` (products shown), `unavailable` (entries in the link that could not be found) and `newCount` (how many you don't have yet). It reports `(addAll)` and `(showMine)`. Because it only sees numbers, it can't know where favorites are kept, which is what keeps it reusable. When `newCount` is 0 its button turns into a disabled "All in your favorites", so pressing "Add all" twice is not possible.

### ConfirmDialog

A general yes-or-no dialog. `FavoritesPage` opens it with `MatDialog` and passes the title, message and button label as `MAT_DIALOG_DATA`. Its two buttons use `[mat-dialog-close]="false"` and `[mat-dialog-close]="true"`, so it has no code of its own: the answer travels back through `afterClosed()` to whoever opened it.

---

## 8. Following the data: ten scenarios

These are the same scenarios the interactive project map (`docs/project-map.html`) steps through, with arrows animating between the boxes, the state at each step, and the code involved.

### First load

1. You open `/products`. The router matches `ProductsPage`. `QueryService` parses the (empty) query string into the default query: all categories, page 1, 25 per page, no sort.
2. `ProductsPage`'s `effect` calls `data.load('all')`, which starts 13 `fetch`es at once. The state of each category flips `idle → loading`. The page shows the loading view.
3. Each file arrives separately. `parseCategoryFile` normalizes it, and that category flips to `loaded`. The `computed` chain re-runs, so rows appear as soon as the first file lands, while "still loading more" shows.
4. When all 13 are in, the chain settles: scope 3,511 → matching 3,511 → sorted → page (25 rows).
5. The page passes inputs down: rows to the table, the brand rows to the brand table, the counts, the pager position.

### Click a sort header

1. You click "Rating". Material's `matSort` cycles to ascending and the table translates it to `{ key: 'rating', direction: 'asc' }` and emits `(sortChange)`.
2. `ProductsPage.onSort` calls `queryService.update({ sort })`. It changes nothing itself.
3. `QueryService` applies the patch (page resets to 1) and navigates. The URL becomes `?sort=rating&dir=asc`.
4. The router reports the new URL, `toSignal` updates, `parseQuery` produces a new query, and the page's `sorted` and `page` recompute.
5. New `[rows]` and `[sort]` come down. The table never touched the URL or a service. Click again: descending. Again: off, and `sort` disappears from the URL.

### Type in the search box

1. You type "cola". Only the local `searchText` changes. The URL, the rows and the stores are untouched.
2. After 300 ms of silence the stream emits, and `FilterBar` emits `(queryChange)` with `{ search: 'cola' }`.
3. The page calls `update`, the page resets to 1, the URL becomes `?q=cola`.
4. `matching` re-runs. On the real data, `cola` matches **547** of 3,511 products, because "Chocolate" contains "cola" (see section 11). The brand table shrinks to 85 brands.
5. Everything below re-renders from the new inputs.

### Tick a brand

1. You tick "Hershey's" in the brand table. It emits `(brandToggle)` with the name.
2. `onBrandToggle` adds it to the current brand list and calls `update({ brands })`.
3. The URL gains `&brand=Hershey%27s` and the page resets to 1.
4. `matching` uses the brands, so the product table narrows to **52** products. `brandRows` ignores the brand filter, so the brand table still shows all 85 brands and you can tick another.

### Favorite a product

1. You click a heart. `FavoriteButton` emits `(toggle)`. It has no idea a favorites list exists.
2. `ProductTable` re-emits it as `(favoriteToggle)` with the row's product.
3. `ProductsPage` calls `favorites.toggle(product)`.
4. `toggleFavorite` returns a new list and the `items` signal changes. That one change is the whole update.
5. An `effect` writes the new list to localStorage.
6. Everything that reads the signal updates: the nav badge (through the `App` shell), every row's heart (through the `keys` set), and the favorites page if it is open. Nobody told them. They all read the same signal.

### Press the Back button

1. The browser moves to the previous URL. The router emits a new `queryParamMap`.
2. `toSignal` updates, `parseQuery` runs, and the `query` signal now has the previous values.
3. The page's `computed`s re-run, the components get new inputs, and `FilterBar`'s `linkedSignal` resets the typed text to the URL's.
4. No component wrote any code for Back. It works because **the URL is the source of truth**: state comes *from* it, and the screen is just a view of the URL.

### A hand-edited or hostile URL

Someone types `?page=-5&sort=__proto__&cat=../../etc/passwd&minRating=zzz&size=0&brand=%00`. `parseQuery` checks each parameter on its own: the page isn't plain digits, so it's 1; `__proto__` isn't on the sort allow-list, so there's no sort; the category isn't one of 13, so it's all; the rating isn't a number, so any; size 0 isn't an allowed page size, so 25. The bad values fall back to defaults and the good ones are kept. The page renders and nothing crashes. (In the browser check, the same URL with `q=<script>alert(1)</script>` rendered the text inertly in the search box, with zero script tags in the page.)

### Open a product page directly

1. Someone opens `/product/0004900056292?cat=soda` in a new tab. Nothing is loaded.
2. `ProductDetailPage` reads `id` and `cat` from the route. Its `resource()` calls `lookup(id, 'soda')`, which checks the id is all digits and loads only `soda.json`.
3. The product is in that file, so `lookup` resolves with it and `complete: true`. The `view` becomes `found`, and `ProductDetail` gets the product and `isFavorite`.
4. Without `?cat=`, or with a wrong one, `lookup` loads all 13 files and searches them. A non-numeric id is rejected before anything loads, and "not found" is only shown if every file loaded.

### Open a shared favorites link, then Add all

1. Someone opens `/favs?fav=chips:0002840073738;soda:0004900056292,9999999999999;evil:1`.
2. `parseFav` keeps `chips:0002840073738`, `soda:0004900056292` and `soda:9999999999999`, and drops `evil:1` (not a category). `refs` is now the shared list, not the visitor's own.
3. `neededCategories` is `['chips', 'soda']`, so the effect loads those two files. As each arrives, `resolveFavorites` re-runs: two products are found and `9999999999999` lands in `unavailable`.
4. The banner reads "a shared list of 2 products … 1 product in the link could not be found". The table shows hearts that reflect the visitor's own favorites. localStorage has not been touched.
5. The visitor clicks **Add all to my favorites**. The banner emits `(addAll)`, the page calls `favorites.addAll` with the two found products, and `mergeFavorites` keeps the visitor's list and appends only the new ones.
6. The `items` signal changes once: the badge goes up, the hearts fill, `newCount` drops to 0 so the banner's button turns into a disabled "All in your favorites", and the `effect` saves to localStorage.

### Clear all

1. On `/favs`, you click **Clear all**. The page opens `ConfirmDialog` through `MatDialog`.
2. **Cancel** closes the dialog with `false`; nothing happens.
3. **Clear all** in the dialog closes it with `true`. `afterClosed()` delivers that to the page, which calls `favorites.clear()`.
4. The list becomes `[]`. The badge disappears, the page's `view` becomes `empty`, and `StatusViews` shows "You have no favorites yet." with **Browse products**.

---

## 9. Testing

**463 tests in 20 files, all passing** (308 in 16 files after the products page, 415 in 19 after the detail page). They run with `npm test -- --watch=false`.

**What is tested, by layer**

- **`lib/`**: every function has a spec with edge cases: hostile URLs (negative pages, `__proto__` sort keys, path-traversal categories, 10,000-character searches), missing data, ties in sorting, empty input, and the real-data quirks.
- **Services**: `ProductDataService` uses a stubbed global `fetch` (`vi.stubGlobal('fetch', …)`) to test success, 503s, network errors, bad JSON, wrong-shaped files, two simultaneous callers sharing one request, retry after failure, and `lookup` with and without a hint. `FavoritesStore` tests persistence and tolerates throwing storage. `QueryService` tests use a **real router** and check that Back actually restores the previous query.
- **Components**: each is created with `TestBed`, given inputs with `setInput`, and checked through its outputs. The search box uses fake timers to prove the 300 ms debounce (nothing at 299 ms, emitted at 300 ms).
- **`ProductsPage` end to end**: the page is opened at a URL with a stubbed `fetch` that returns four products per category, and the tests click real headers, boxes and hearts.
- **`ProductDetailPage` end to end**: found with and without a hint, a wrong hint, ids in two files, unknown and hostile ids, failed files (error, not "not found"), and the heart.
- **`FavoritesPage` end to end**: favorites are seeded in localStorage and the page is opened through a real router. The tests check that only the needed files load, remove, sort in the URL, Clear all with Cancel and with confirm (the dialog is found in the overlay container), the empty state, a favorite added elsewhere showing up at once, a shared list that leaves your own favorites alone, Add all merging without repeats and skipping dead ids, hostile `fav` links, Copy link succeeding and failing (with `navigator.clipboard` stubbed), and loading and error states. Material animations are turned off in these tests with the `MATERIAL_ANIMATIONS` token, so dialogs open and close at once.

A representative end-to-end test, to show the style:

```ts
it('ticking a brand in the summary filters the products, and the summary keeps every brand', async () => {
  await open('/products?cat=soda');
  const brandRows = () => [...root.querySelectorAll('app-brand-summary-table tr.mat-mdc-row')];
  const brands = () => brandRows().map((row) => cell(row, 'brand'));
  expect(brands()).toEqual(['Acme', '(No brand)', 'Globex']);

  brandRows()[0]!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  await settle();

  expect(queryParams()['brand']).toBe('Acme');
  expect(names().sort()).toEqual(['soda item 0', 'soda item 2']);
  expect(brands()).toEqual(['Acme', '(No brand)', 'Globex']);
});
```

**Mutation checks.** A passing test only means something if it can fail. Behaviors were deliberately broken to confirm the tests catch it, then restored: removing the brand-facet logic (so the summary shrinks) and removing the page reset on filter change on the products page; on the favorites page, making Add all replace your list instead of merging (1 test failed) and ignoring the shared list (7 failed). Each made the expected tests fail.

**Real data.** A separate script runs `parseCategoryFile` over all 13 downloaded files: all 3,511 products normalize, and it prints the quirk counts quoted in section 2.

**Mistakes in the tests, found and fixed**, in case they come up: a nav-link text assertion read "Favorites0" because the hidden badge text is still in the DOM (fixed by asserting the `aria-label`); the Back test failed until the router's history listener was started with `router.setUpLocationChangeListener()`; and 14 failures in the page spec were test mistakes (a row selector that also matched the brand table, wrong id arithmetic, and a wrong expectation that Clear filters keeps the category).

---

## 10. What was checked in a real browser

Run on `http://localhost:4200/products` in Chrome, with the console empty at the end:

| Check | Result |
|---|---|
| First load | "Showing 3,511 of 3,511 products", brand table "Brands (482)" (Kroger 297, "(No brand)" 186, Private Selection 117), thumbnails load, dashes for missing values. |
| Sort | Clicking Rating wrote `sort=rating&dir=asc`, then `desc`. The top rows were all 5.0. |
| Search | The URL did not change at 150 ms and had `q=cola` at 600 ms (the debounce). 547 products matched. |
| Brand tick | Ticking Hershey's added `brand=Hershey%27s`, the table showed 52, and the brand table still listed all 85 brands. |
| Back and Forward | Back restored 547 products, Forward restored 52. |
| Paging | Next page wrote `page=2`; the range label read "26 – 50 of 3511"; Back returned to page 1. |
| Favorites | Two hearts toggled: the badge read 2, the nav `aria-label` read "Favorites, 2 saved", and localStorage held two entries. A reload kept all three. |
| Deep link | `?cat=soda&minRating=4&sort=calories&dir=asc&size=10` showed "207 of 300", only Soda rows, calories ascending (10, 10, 30 …), the right header marked sorted, and the category select showing "Soda". |
| Hostile URL | Fell back to defaults; the `<script>` in `q` rendered inert. |
| Junk URL | `page=abc&sort=password&cat=SODA&…` showed the default view, 25 rows. |

**One bug found and fixed:** the brand table was 378 px wide inside a 325 px column, so "Avg rating" was clipped and the table scrolled sideways. The fix was in `brand-summary-table.ts` (`th, td { padding: 0 8px; }`) and `products-page.scss` (`minmax(260px, 380px)`).

**The detail page** was checked in Chrome too: opening a row, the large picture, a full label, a label with no values, a product with several labels, an ingredients-only product, a link with no hint (all 13 files load), an unknown id, a hostile id, the heart and the nav count, and Back to products. That check also found the Favorites badge was a bare dot (Material's "small" badge hides the number); it now shows the count.

**The favorites page** was checked in the app's browser on `http://localhost:4200/favs`, with no console errors:

| Check | Result |
|---|---|
| Your list | Favorites added from the products page appear in the order saved, with pictures, and "3 favorites". |
| Sort | Clicking Rating wrote `sort=rating&dir=asc`, then `desc`; the rows reordered (4.9, 4.0, 3.0). |
| Copy link | "Link copied. Anyone with it can see this list." The link was `/favs?fav=chips:0002840073738,0002840069435;soda:0004900007546`. |
| Shared link | A link with one product you had, two new ones, an unknown id and junk groups showed 3 products, said 1 could not be found, and left your own list (badge 3) alone. |
| Add all | The badge went from 3 to 5 with no repeats, every heart filled, and the button became a disabled "All in your favorites". |
| Remove | One row removed; the count and badge both read 4. |
| Clear all | Cancel kept all 4; confirming emptied the list and showed "You have no favorites yet." with Browse products. |
| Hostile `fav` | `fav=`, `fav=%00&sort=__proto__&page=-1&size=99999`, a 35,000-character list, and `fav=constructor:1;__proto__:2` all showed "a shared list of 0 products" without an error. |

Not checked: copying over plain http from another computer, which is the case the clipboard fallback exists for. The failure message is covered by a test.

---

## 11. What is built, what remains, what to know

### Built

Every page and requirement in the spec: the models, all ten `lib/` modules, the three services, the routes (`/products`, `/product/:id`, `/favs`), the `App` shell, all three pages and every component they use, with specs, a passing production build, and a browser check of each page with a clean console.

### Not done yet

1. **The README.** `README.md` is currently a single line (`# Grocery catalog app`). The spec asks for: how to run it, a component diagram, a table of shared state (where it lives and why), a table of child-to-parent events (emitter, payload, handler), three example deep links, one shared favorites link, and a state walkthrough of five places. **The second half of that walkthrough must be written by you**, in your own words; the AI may draft the rest. Sections 3, 4, 7 and 8 of this document are raw material for it.
2. **A commit and a push**, whenever you say so. Nothing has been committed or pushed yet.

### Things noticed

These are observations, not decisions.

- **The search is a substring match where every word must match.** `cola` matches 547 products because "chocolate" contains "cola". Matching whole words or word starts would change that. Nothing has been decided.
- **The paginator's range label has no thousands separator.** It reads "1 – 25 of 3511" while `ResultCount` reads "3,511". That's Material's default label; a custom `MatPaginatorIntl` would change it.
- **The `Clear filters` button also resets the category**, because category is a filter. It keeps sort and page size.
- **Brand names containing apostrophes** appear in the URL as `%27` (`Hershey%27s`). That's correct, just not pretty.
- **Opening a product is a button, not a link,** so it can't be opened in a new tab. A `routerLink` in the cell would allow that, at the cost of the table knowing about routes.
- **"Back to products" on the detail page goes to plain `/products`,** forgetting the filters you came from. The browser's Back button returns to them.
- **A favorite whose product has disappeared is kept**, not deleted. Your own list says how many could not be found.
- **Removing a favorite does not ask; Clear all does.** Remove is one row, and the heart on the products page puts it back (at the end of the list).
- **In a shared list, the hearts change your own favorites,** not the shared list. The spec asks for a favorite control on every product row.

### Practical notes

- On Windows, `pkill -f "ng serve"` does not stop the dev server. Find the process listening on port 4200 and stop it by id.
- `npm run dev` fails with "Port 4200 is already in use" if an earlier `ng serve` is still running.

---

## 12. SLO map

| SLO | What it asks | Where it is exercised |
|---|---|---|
| J1 | `const` and `let` only | Every file. No `var` anywhere. |
| J4A | `map`, `filter`, `reduce` | `filterProducts` (filter), `summarizeBrands` (reduce), `normalizeProduct` and `parseCategoryFile` (map, flatMap), `serializeFav` and `resolveFavorites` (reduce), `FavoritesPage.newCount` (filter). |
| J5A | Short-circuiting, ternary, destructuring | `filterProducts` chains `&&`/`||` conditions; `summarizeBrands` destructures rows; `sortRows` and the table cells use ternaries; `FavoritesPage` uses `??` to pick the shared or own list, destructures `{ page, pageSize }` and `{ category, id }`, and `?.` for `navigator.clipboard`. |
| AJ2A | Promises and handling rejects | `ProductDataService`: `fetch`, `await`, `try`/`catch`, `response.ok`, a failed load that becomes an error state instead of a crash, `Promise.all` in `loadAll` and `loadCategories`. `FavoritesPage.onCopyLink`: `navigator.clipboard.writeText` with `.catch` falling back, `Promise.resolve` / `Promise.reject`, and a `try`/`catch` that shows a message when copying fails. `ProductDetailPage`: `resource()` around an async lookup. |
| T1A | Interfaces with required and optional fields | `RawProduct` (almost everything optional), `Product`, `ProductQuery`, `FavoritesQuery`, `CategoryState`, `ProductLookup`, `ResolvedFavorites<P>`, `ConfirmDialogData`. |
| T2A | Type annotations | Every parameter and return in `models/`, `lib/` and `services/`; strict mode on. |
| SR1A | Local, shared, URL and server state | Section 3's table, and where each lives. |
| SR4A | Signals, computed values and effects | `FavoritesStore` (signal, computed count and keys, effect that saves); `ProductDataService`; `QueryService` (`toSignal`, `computed` with an equality check); `ProductsPage` and `FavoritesPage` (`computed`s, some with equality checks, and an `effect` that loads files); `ProductDetailPage` (`resource()`); `FilterBar` (`linkedSignal`). |
| P5 | localStorage across sessions | `FavoritesStore` reads at startup and saves in an effect, tolerating missing, full or blocked storage. |
| Q1 | Readable code | Small functions, clear names, comments that say why. |
| Q2 | Modularization | `models/`, `lib/`, `services/`, `components/`, `pages/`, with pure logic kept out of Angular. |
| Q3 | Testing | Specs for every lib file, service, component and page. 463 tests in 20 files, plus mutation checks. |
| Q4 | Explaining unusual code | This document, `docs/design.md`, and the README (not written yet). |

---

## 13. Angular concepts used, in plain words

- **Signal.** A box holding a value that notifies whoever read it when the value changes. `const count = signal(0)`; read with `count()`; change with `count.set(1)` or `count.update(n => n + 1)`.
- **`computed`.** A value worked out from other signals. It re-runs only when something it read changes, and it remembers its last result. You never set it. This is how filtered rows, sorted rows and the brand summary stay in sync with their source without anyone updating them.
- **`effect`.** Code that runs when the signals it read change. Used for things that *do* something outside the app, like saving to localStorage or starting a fetch. (Rule of thumb: derive with `computed`, act with `effect`.)
- **`linkedSignal`.** A writable signal that resets when something it's linked to changes. The search box's typed text.
- **`input()` / `output()`.** The component's public surface. `input()` is a read-only signal the parent sets; `output()` is an event the component emits. `input.required<T>()` makes the parent supply it.
- **`toSignal` / `toObservable`.** Bridges between Angular's signals and RxJS streams. `toSignal` is how the router's observable query params become a signal; `toObservable` is how the search text gets a debounce.
- **`inject()`.** Asks Angular for a service. Because only containers do this, a quick scan for `inject(` shows exactly which components touch services.
- **`providedIn: 'root'`.** One shared instance for the whole app, which is what makes `FavoritesStore` a *shared* store.
- **Standalone component.** A component that lists its own imports instead of belonging to a module.
- **`matSort`, `mat-table`.** Material's table and sort directives. They draw headers, arrows and `aria-sort`; the app only translates their events.
- **`trackBy`.** Tells a table how to tell rows apart so it can reuse DOM nodes. Here: by `category:id`.
- **`resource()`.** Wraps an async function in signals (`isLoading`, `hasValue`, `value`) and re-runs it when its params change, ignoring answers to older requests. The detail page's lookup.
- **`MatDialog` / `MatSnackBar`.** Material services that open a dialog or a short message on top of the page. Only the page calls them; the dialog's answer comes back through `afterClosed()`.

---

## 14. Running it

```bash
npm install
npm run dev          # ng serve, http://localhost:4200
npm test -- --watch=false
npm run build        # production build to dist/
```

The app fetches its data live from `https://grocery-browser-vtn2.web.app/data/`, so it needs a network connection. Nothing from the data host is stored in the repository.
