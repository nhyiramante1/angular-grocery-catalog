import { RawNutritionInfo } from '../models/product';
import { ingredientsFrom, nutritionFrom } from './nutrition';

const label = (overrides: Partial<RawNutritionInfo> = {}): RawNutritionInfo => ({
  nutrients: [],
  ...overrides,
});

describe('nutritionFrom', () => {
  it.each([null, undefined, 'none', 7, {}, []])('gives no labels for %j', (value) => {
    expect(nutritionFrom(value)).toEqual([]);
  });

  it('skips entries that are not objects', () => {
    expect(nutritionFrom([null, 5, 'x', label()])).toHaveLength(1);
  });

  describe('nutrients', () => {
    const nutrient = (displayName: string, quantity: number | null, code = 'GRM') => ({
      displayName,
      quantity,
      unitOfMeasure: { code },
    });

    it('reads the name, amount, unit and daily value', () => {
      const [facts] = nutritionFrom([
        label({
          nutrients: [
            {
              displayName: 'Sodium',
              quantity: 60,
              percentDailyIntake: 3,
              unitOfMeasure: { code: 'MGM' },
            },
          ],
        }),
      ]);

      expect(facts!.nutrients).toEqual([
        { name: 'Sodium', amount: 60, unit: 'mg', dailyValuePercent: 3 },
      ]);
    });

    it('leaves out nutrients that have neither an amount nor a daily value', () => {
      const [facts] = nutritionFrom([
        label({
          nutrients: [nutrient('Protein', null), nutrient('Fiber', 2), { displayName: 'Iron' }],
        }),
      ]);

      expect(facts!.nutrients.map((fact) => fact.name)).toEqual(['Fiber']);
    });

    it('keeps a nutrient that has only a daily value', () => {
      const [facts] = nutritionFrom([
        label({ nutrients: [{ displayName: 'Calcium', percentDailyIntake: 10 }] }),
      ]);

      expect(facts!.nutrients).toEqual([
        { name: 'Calcium', amount: null, unit: '', dailyValuePercent: 10 },
      ]);
    });

    it('keeps a genuine zero', () => {
      const [facts] = nutritionFrom([label({ nutrients: [nutrient('Trans Fat', 0)] })]);

      expect(facts!.nutrients[0]).toMatchObject({ name: 'Trans Fat', amount: 0 });
    });

    it('falls back to the description when there is no display name', () => {
      const [facts] = nutritionFrom([
        label({ nutrients: [{ description: 'protein, total', quantity: 4 }] }),
      ]);

      expect(facts!.nutrients[0]!.name).toBe('protein, total');
    });

    it('drops a nutrient with no name at all', () => {
      const [facts] = nutritionFrom([label({ nutrients: [{ quantity: 4 }] })]);

      expect(facts!.nutrients).toEqual([]);
    });

    it('puts nutrients in the order of a nutrition label, unknown ones last', () => {
      const [facts] = nutritionFrom([
        label({
          nutrients: [
            nutrient('Zinc', 1, 'MGM'),
            nutrient('Protein', 2),
            nutrient('Sodium', 3, 'MGM'),
            nutrient('Calories', 100, 'E14'),
            nutrient('Biotin', 5, 'MC'),
            nutrient('Total Fat', 4),
          ],
        }),
      ]);

      expect(facts!.nutrients.map((fact) => fact.name)).toEqual([
        'Calories',
        'Total Fat',
        'Sodium',
        'Protein',
        'Zinc',
        'Biotin',
      ]);
    });

    it.each([
      ['GRM', 'g'],
      ['MGM', 'mg'],
      ['MC', 'mcg'],
      ['E14', 'kcal'],
      ['NIU', 'IU'],
      ['D70', ''],
      ['SOMETHING', ''],
    ])('shows unit code %j as %j', (code, expected) => {
      const [facts] = nutritionFrom([label({ nutrients: [nutrient('X', 1, code)] })]);

      expect(facts!.nutrients[0]!.unit).toBe(expected);
    });

    it('gives no unit when the data names none', () => {
      const [facts] = nutritionFrom([
        label({ nutrients: [{ displayName: 'Sugar', quantity: 5 }] }),
      ]);

      expect(facts!.nutrients[0]!.unit).toBe('');
    });

    it('survives nutrients of the wrong shape', () => {
      const [facts] = nutritionFrom([
        label({ nutrients: [null, 5, 'x', { displayName: 7, quantity: 'lots' }] as never }),
      ]);

      expect(facts!.nutrients).toEqual([]);
    });
  });

  describe('serving size', () => {
    const serving = (servingSize: RawNutritionInfo['servingSize']) =>
      nutritionFrom([label({ servingSize })])[0]!.servingSize;

    it('joins the amount and the data’s own abbreviation', () => {
      expect(serving({ quantity: 12, unitOfMeasure: { abbreviation: 'fl oz' } })).toBe('12 fl oz');
    });

    it.each([
      ['G21', 'cup'],
      ['H87', 'piece'],
      ['G25', 'tsp'],
    ])('names unit code %j as %j when there is no abbreviation', (code, expected) => {
      expect(serving({ quantity: 1, unitOfMeasure: { code } })).toBe(`1 ${expected}`);
    });

    it('falls back to the unit name in lower case', () => {
      expect(serving({ quantity: 2, unitOfMeasure: { name: 'KNOT' } })).toBe('2 knot');
    });

    it('shows just the amount when the unit is unknown', () => {
      expect(serving({ quantity: 3, unitOfMeasure: {} })).toBe('3');
    });

    it.each([null, undefined, {}, { unitOfMeasure: { code: 'GRM' } }])(
      'is null when there is no amount: %j',
      (value) => {
        expect(serving(value)).toBeNull();
      },
    );
  });

  describe('servings per package', () => {
    const servings = (servingsPerPackage: RawNutritionInfo['servingsPerPackage']) =>
      nutritionFrom([label({ servingsPerPackage })])[0]!.servingsPerPackage;

    it('is the plain number', () => {
      expect(servings({ value: 12, description: '12.0' })).toBe('12');
    });

    it.each(['6.0 About', '1.0 Approximately'])('says "about" for %j', (description) => {
      expect(servings({ value: 6, description })).toBe('about 6');
    });

    it('uses the description when there is no number', () => {
      expect(servings({ description: 'Varies' })).toBe('Varies');
    });

    it.each([null, undefined, {}])('is null for %j', (value) => {
      expect(servings(value)).toBeNull();
    });
  });

  describe('preparation', () => {
    const preparation = (name: string | null | undefined) =>
      nutritionFrom([label({ preparationState: { name } })])[0]!.preparation;

    it('keeps a real preparation state', () => {
      expect(preparation('Prepared')).toBe('Prepared');
    });

    it.each(['Unspecified', 'unspecified', null, undefined, '  '])('is null for %j', (name) => {
      expect(preparation(name)).toBeNull();
    });
  });

  it('keeps every label when a product has several', () => {
    const labels = nutritionFrom([
      label({ preparationState: { name: 'Prepared' } }),
      label({ preparationState: { name: 'Unprepared' } }),
    ]);

    expect(labels.map((facts) => facts.preparation)).toEqual(['Prepared', 'Unprepared']);
  });

  it('keeps a label that has no usable nutrients, so the page can say so', () => {
    expect(nutritionFrom([label({ nutrients: null })])).toEqual([
      { preparation: null, servingSize: null, servingsPerPackage: null, nutrients: [] },
    ]);
  });
});

describe('ingredientsFrom', () => {
  it('takes the first entry that has an ingredient list', () => {
    const info = [
      label({ ingredientStatement: '  ' }),
      label({ ingredientStatement: ' Water, Sugar. ' }),
      label({ ingredientStatement: 'Other' }),
    ];

    expect(ingredientsFrom(info)).toBe('Water, Sugar.');
  });

  it.each([null, undefined, [], [label()], 'none'])('is null for %j', (info) => {
    expect(ingredientsFrom(info)).toBeNull();
  });
});
