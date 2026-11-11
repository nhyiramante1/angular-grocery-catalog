import {
  NutrientFact,
  NutritionFacts,
  RawNutrient,
  RawNutritionInfo,
  RawUnit,
} from '../models/product';
import { asArray, finiteNumberOrNull, textOrNull } from './raw-values';

/**
 * Units for nutrient amounts. Only codes that mean the same thing every time are listed. The data
 * also has codes like D70 on lines such as "Vitamin C", which cannot be trusted, so an unknown
 * code gives no unit rather than a wrong one.
 */
const NUTRIENT_UNITS: Readonly<Record<string, string>> = {
  GRM: 'g',
  MGM: 'mg',
  MC: 'mcg',
  E14: 'kcal',
  KJO: 'kJ',
  NIU: 'IU',
  dup_F2: 'IU',
  MLT: 'ml',
};

/** Units for serving sizes. The data's own abbreviation is used first when it has one. */
const SERVING_UNITS: Readonly<Record<string, string>> = {
  GRM: 'g',
  ONZ: 'oz',
  OZ: 'oz',
  OZA: 'fl oz',
  FO: 'fl oz',
  MLT: 'ml',
  ML: 'ml',
  G21: 'cup',
  G25: 'tsp',
  G24: 'tbsp',
  PK: 'pk',
  EA: 'each',
  H87: 'piece',
  U2: 'tablet',
  '1N': 'count',
  V2: 'pouch',
  BX: 'box',
  LK: 'link',
};

/** The order of a US nutrition label. Anything not listed goes after these, in its own order. */
const LABEL_ORDER = [
  'calories',
  'calories from fat',
  'total fat',
  'saturated fat',
  'trans fat',
  'polyunsaturated fat',
  'monounsaturated fat',
  'cholesterol',
  'sodium',
  'total carbohydrate',
  'dietary fiber',
  'sugar',
  'added sugar',
  'protein',
  'vitamin d',
  'calcium',
  'iron',
  'potassium',
];

const rankOf = (name: string): number => {
  const index = LABEL_ORDER.indexOf(name.toLowerCase());
  return index === -1 ? LABEL_ORDER.length : index;
};

const nutrientUnit = (unit: RawUnit | null | undefined): string => {
  const code = textOrNull(unit?.code);
  return code === null ? '' : (NUTRIENT_UNITS[code] ?? '');
};

const servingUnit = (unit: RawUnit | null | undefined): string => {
  const code = textOrNull(unit?.code);
  return (
    textOrNull(unit?.abbreviation) ??
    (code === null ? undefined : SERVING_UNITS[code]) ??
    textOrNull(unit?.name)?.toLowerCase() ??
    ''
  );
};

/** "12 fl oz", or null when the data gives no amount. */
const servingSizeFrom = (info: RawNutritionInfo): string | null => {
  const quantity = finiteNumberOrNull(info.servingSize?.quantity);
  return quantity === null
    ? null
    : `${quantity} ${servingUnit(info.servingSize?.unitOfMeasure)}`.trim();
};

/** "about 12" or "12". The data says "About" or "Approximately" in a description string. */
const servingsPerPackageFrom = (info: RawNutritionInfo): string | null => {
  const value = finiteNumberOrNull(info.servingsPerPackage?.value);
  const description = textOrNull(info.servingsPerPackage?.description);
  if (value === null) {
    return description;
  }
  return /about|approx/i.test(description ?? '') ? `about ${value}` : String(value);
};

const nutrientFrom = (raw: RawNutrient | null): NutrientFact | null => {
  const name = textOrNull(raw?.displayName) ?? textOrNull(raw?.description);
  const amount = finiteNumberOrNull(raw?.quantity);
  const dailyValuePercent = finiteNumberOrNull(raw?.percentDailyIntake);
  if (raw === null || name === null || (amount === null && dailyValuePercent === null)) {
    return null;
  }
  return { name, amount, unit: nutrientUnit(raw.unitOfMeasure), dailyValuePercent };
};

const factsFrom = (info: RawNutritionInfo): NutritionFacts => {
  const preparation = textOrNull(info.preparationState?.name);
  return {
    preparation: preparation?.toLowerCase() === 'unspecified' ? null : preparation,
    servingSize: servingSizeFrom(info),
    servingsPerPackage: servingsPerPackageFrom(info),
    nutrients: asArray<RawNutrient | null>(info.nutrients)
      .map(nutrientFrom)
      .filter((fact): fact is NutrientFact => fact !== null)
      .sort((a, b) => rankOf(a.name) - rankOf(b.name)),
  };
};

const entriesFrom = (info: unknown): RawNutritionInfo[] =>
  asArray<RawNutritionInfo | null>(info).filter(
    (entry): entry is RawNutritionInfo => typeof entry === 'object' && entry !== null,
  );

/**
 * Every nutrition label the product has, with nutrients in label order. Nutrients with neither
 * an amount nor a daily value are left out, since about a third of them have nothing to show.
 */
export const nutritionFrom = (info: unknown): NutritionFacts[] => entriesFrom(info).map(factsFrom);

/** The ingredient list from the first nutrition entry that has one. */
export const ingredientsFrom = (info: unknown): string | null =>
  entriesFrom(info)
    .map((entry) => textOrNull(entry.ingredientStatement))
    .find((text) => text !== null) ?? null;
