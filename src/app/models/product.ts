/** The 13 category files hosted by the instructor, one JSON file per name. */
export const CATEGORIES = [
  'beer',
  'bread',
  'chips',
  'chocolate',
  'cookies',
  'fruit',
  'meat',
  'medication',
  'seasonings',
  'soda',
  'soup',
  'vegetables',
  'vitamins',
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Type guard for anything that arrives from the URL, localStorage, or JSON. */
export const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);

export const TEMPERATURES = ['ambient', 'refrigerated', 'frozen'] as const;

export type Temperature = (typeof TEMPERATURES)[number];

export const isTemperature = (value: unknown): value is Temperature =>
  typeof value === 'string' && (TEMPERATURES as readonly string[]).includes(value);

/** Shown for products with no brand, so they can still be listed, sorted and filtered. */
export const NO_BRAND = '(No brand)';

/**
 * The parts of a raw Kroger product this app reads. Only `productId` is required:
 * every other field is missing or null on some products.
 */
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

/** A unit as the data gives it. Which of the three fields are present varies a lot. */
export interface RawUnit {
  code?: string | null;
  abbreviation?: string | null;
  name?: string | null;
}

export interface RawNutritionInfo {
  ingredientStatement?: string | null;
  servingSize?: { quantity?: number | null; unitOfMeasure?: RawUnit | null } | null;
  servingsPerPackage?: { value?: number | null; description?: string | null } | null;
  /** "Prepared", "Unprepared", "Unspecified" and so on. */
  preparationState?: { name?: string | null } | null;
  nutrients?: RawNutrient[] | null;
}

/** `quantity` is absent on many entries (calories included), which means "unknown", not zero. */
export interface RawNutrient {
  code?: string;
  displayName?: string | null;
  description?: string | null;
  quantity?: number | null;
  percentDailyIntake?: number | null;
  unitOfMeasure?: RawUnit | null;
}

export interface RawImage {
  featured?: boolean;
  sizes?: RawImageSize[] | null;
}

export interface RawImageSize {
  size?: string;
  url?: string;
}

/** One line of a nutrition label. Only lines with an amount or a daily value are kept. */
export interface NutrientFact {
  name: string;
  /** Null when only a daily-value percentage is given. */
  amount: number | null;
  /** "g", "mg", "kcal" and so on; empty when the data does not say. */
  unit: string;
  dailyValuePercent: number | null;
}

/** One nutrition label. A product can have several (for example prepared and unprepared). */
export interface NutritionFacts {
  /** "Prepared", "Mix" and so on; null when the data says "Unspecified" or nothing. */
  preparation: string | null;
  servingSize: string | null;
  servingsPerPackage: string | null;
  /** Empty when the label lists no usable values. */
  nutrients: NutrientFact[];
}

/** A product after normalizing: every derived value is computed once, when the file loads. */
export interface Product {
  /** `category:id`. The same productId appears in more than one file, so the id alone is not unique. */
  key: string;
  id: string;
  /** Which category file this product was loaded from. */
  category: Category;
  description: string;
  brand: string | null;
  /** Kroger's own category labels, with repeats removed. */
  departments: string[];
  size: string | null;
  /** Null when the product has no reviews (the data stores those as 0). */
  rating: number | null;
  reviewCount: number;
  /** Null when the nutrition data has no calorie value. */
  caloriesPerServing: number | null;
  temperature: Temperature | null;
  countryOrigin: string | null;
  /** True when the product has a nutritionInformation entry at all. */
  hasNutrition: boolean;
  thumbnailUrl: string | null;
  /** A larger picture for the detail page. Null if the product has no usable image. */
  imageUrl: string | null;
  /** The ingredient list, from the first nutrition entry that has one. */
  ingredients: string | null;
  /** Every nutrition label the product has; empty when it has none. */
  nutrition: readonly NutritionFacts[];
  /** Lower-cased description and brand, built once so searching does not rebuild it per row. */
  searchText: string;
}

/** Identifies one product across all category files. Used for favorites and shared links. */
export interface FavoriteRef {
  category: Category;
  id: string;
}

export const productKey = (category: Category, id: string): string => `${category}:${id}`;

/** Product ids in the data are all digits. Anything else cannot be a real product. */
export const isProductId = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{1,20}$/.test(value);

export const brandLabel = (product: Pick<Product, 'brand'>): string => product.brand ?? NO_BRAND;
