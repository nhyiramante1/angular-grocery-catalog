import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { NutritionFacts } from '../models/product';

/**
 * Nutrition labels and the ingredient list. About one product in five has no nutrition data and
 * some labels have no usable values, so every case says what is missing instead of showing an
 * empty table.
 */
@Component({
  selector: 'app-nutrition-panel',
  imports: [DecimalPipe],
  template: `
    <h2 class="heading">Nutrition</h2>

    @if (nutrition().length === 0) {
      <p class="missing">No nutrition information is available for this product.</p>
    } @else {
      @for (facts of nutrition(); track $index) {
        <section class="label" [attr.aria-label]="describe(facts)">
          @if (facts.preparation || nutrition().length > 1) {
            <h3 class="preparation">{{ facts.preparation ?? 'Nutrition facts' }}</h3>
          }
          @if (facts.servingSize || facts.servingsPerPackage) {
            <p class="serving">
              @if (facts.servingSize) {
                <span>Serving size {{ facts.servingSize }}</span>
              }
              @if (facts.servingsPerPackage) {
                <span>Servings per package {{ facts.servingsPerPackage }}</span>
              }
            </p>
          }
          @if (facts.nutrients.length === 0) {
            <p class="missing">This label lists no nutrient values.</p>
          } @else {
            <table>
              <thead>
                <tr>
                  <th scope="col">Nutrient</th>
                  <th scope="col" class="numeric">Amount</th>
                  <th scope="col" class="numeric">% Daily value</th>
                </tr>
              </thead>
              <tbody>
                @for (nutrient of facts.nutrients; track $index) {
                  <tr>
                    <th scope="row">{{ nutrient.name }}</th>
                    <td class="numeric">
                      {{
                        nutrient.amount === null
                          ? '—'
                          : (nutrient.amount | number: '1.0-2') +
                            (nutrient.unit ? ' ' + nutrient.unit : '')
                      }}
                    </td>
                    <td class="numeric">
                      {{
                        nutrient.dailyValuePercent === null
                          ? '—'
                          : (nutrient.dailyValuePercent | number: '1.0-0') + '%'
                      }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
      }
      <p class="note">Nutrients with no listed value are left out.</p>
    }

    <h2 class="heading">Ingredients</h2>
    @if (ingredients()) {
      <p class="ingredients">{{ ingredients() }}</p>
    } @else {
      <p class="missing">No ingredient list is available for this product.</p>
    }
  `,
  styles: `
    .heading {
      margin: 24px 0 8px;
      font: var(--mat-sys-title-large);
    }
    .heading:first-child {
      margin-top: 0;
    }
    .label {
      margin-bottom: 16px;
    }
    .preparation {
      margin: 0 0 4px;
      font: var(--mat-sys-title-medium);
    }
    .serving {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 24px;
      margin: 0 0 8px;
      color: var(--mat-sys-on-surface-variant);
    }
    .missing {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
    .note {
      margin: 0;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .ingredients {
      margin: 0;
      max-width: 70ch;
      line-height: 1.5;
    }
    table {
      width: 100%;
      max-width: 520px;
      border-collapse: collapse;
    }
    th,
    td {
      padding: 6px 8px;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      text-align: left;
      font-weight: normal;
    }
    thead th {
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-on-surface-variant);
    }
    tbody th {
      font-weight: 500;
    }
    .numeric {
      text-align: right;
      white-space: nowrap;
    }
  `,
})
export class NutritionPanel {
  /** Every nutrition label the product has; empty when it has none. */
  readonly nutrition = input.required<readonly NutritionFacts[]>();

  readonly ingredients = input<string | null>(null);

  protected readonly describe = (facts: NutritionFacts): string =>
    facts.preparation === null ? 'Nutrition facts' : `Nutrition facts, ${facts.preparation}`;
}
