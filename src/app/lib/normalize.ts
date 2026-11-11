import {
  Category,
  Product,
  RawImage,
  RawImageSize,
  RawNutrient,
  RawNutritionInfo,
  RawProduct,
  TEMPERATURES,
  Temperature,
  productKey,
} from '../models/product';

import { ingredientsFrom, nutritionFrom } from './nutrition';
import { asArray, finiteNumberOrNull, textOrNull } from './raw-values';

const NO_DESCRIPTION = '(No description)';

/** Picture sizes for the table and for the detail page, best match first. */
const THUMBNAIL_SIZES = ['thumbnail'];
const DETAIL_IMAGE_SIZES = ['large', 'medium', 'xlarge', 'small', 'thumbnail'];

const temperatureFrom = (indicator: unknown): Temperature | null => {
  const lowered = typeof indicator === 'string' ? indicator.trim().toLowerCase() : '';
  return TEMPERATURES.find((temperature) => temperature === lowered) ?? null;
};

/**
 * Calories per serving. Many products have a calorie entry with no `quantity`, and some have
 * several nutrition entries (prepared / unprepared), so take the first entry that has a number.
 * Anything else is unknown (null), never 0.
 */
const caloriesFrom = (info: unknown): number | null => {
  const entry = asArray<RawNutritionInfo | null>(info)
    .flatMap((nutrition) => asArray<RawNutrient | null>(nutrition?.nutrients))
    .find(
      (nutrient) => nutrient?.code === 'ENER-' && finiteNumberOrNull(nutrient.quantity) !== null,
    );
  return finiteNumberOrNull(entry?.quantity);
};

/**
 * A picture of the featured image (the first image if none is marked featured), in the first of
 * the wanted sizes that exists.
 */
const imageFrom = (images: unknown, wantedSizes: readonly string[]): string | null => {
  const list = asArray<RawImage | null>(images);
  const image = list.find((candidate) => candidate?.featured) ?? list[0];
  const sizes = asArray<RawImageSize | null>(image?.sizes);
  for (const wanted of wantedSizes) {
    const url = textOrNull(sizes.find((size) => size?.size === wanted)?.url);
    if (url !== null) {
      return url;
    }
  }
  return null;
};

export const normalizeProduct = (raw: RawProduct, category: Category): Product => {
  const id = String(raw.productId);
  const description = textOrNull(raw.description) ?? NO_DESCRIPTION;
  const brand = textOrNull(raw.brand);

  // The data stores "no reviews yet" as a rating of 0. That is unrated, not zero stars.
  const reviewCount = Math.floor(finiteNumberOrNull(raw.ratingsAndReviews?.totalReviewCount) ?? 0);
  const average = finiteNumberOrNull(raw.ratingsAndReviews?.averageOverallRating);

  return {
    key: productKey(category, id),
    id,
    category,
    description,
    brand,
    departments: [...new Set(asArray<string>(raw.categories).filter((name) => textOrNull(name)))],
    size: textOrNull(asArray<{ size?: string | null } | null>(raw.items)[0]?.size),
    rating: reviewCount > 0 ? average : null,
    reviewCount: Math.max(0, reviewCount),
    caloriesPerServing: caloriesFrom(raw.nutritionInformation),
    temperature: temperatureFrom(raw.temperature?.indicator),
    countryOrigin: textOrNull(raw.countryOrigin),
    hasNutrition: asArray(raw.nutritionInformation).length > 0,
    thumbnailUrl: imageFrom(raw.images, THUMBNAIL_SIZES),
    imageUrl: imageFrom(raw.images, DETAIL_IMAGE_SIZES),
    ingredients: ingredientsFrom(raw.nutritionInformation),
    nutrition: nutritionFrom(raw.nutritionInformation),
    searchText: `${description} ${brand ?? ''}`.toLowerCase(),
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasProductId = (value: unknown): value is RawProduct =>
  isRecord(value) && typeof value['productId'] === 'string' && value['productId'] !== '';

/**
 * Turns a parsed category file (`{ data: [...] }`) into products. Throws if the file is not in
 * the expected shape, so the caller can show its error state. Entries without a productId are
 * skipped rather than failing the whole file.
 */
export const parseCategoryFile = (json: unknown, category: Category): Product[] => {
  const data = isRecord(json) ? json['data'] : undefined;
  if (!Array.isArray(data)) {
    throw new Error(`The ${category} data file is not in the expected format.`);
  }
  return data.filter(hasProductId).map((raw) => normalizeProduct(raw, category));
};
