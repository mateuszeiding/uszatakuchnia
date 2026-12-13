import { describe, expect, it } from 'vitest';

import { buildShopping, sumText } from '../shoppingList';
import { resolveRef } from '../stepRefs';
import {
    amountText,
    effectiveLines,
    type SubsMap,
    variantAmount,
    variantParts,
} from '../substitutes';

import {
    type IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';

const G = 1;
const SZT = 2;
const ZAB = 3;
const LYZ = 4;
const units: IUnit[] = [
    { id: G, name: 'g', noQty: false },
    { id: SZT, name: 'sztuka', forms: ['sztuka', 'sztuki', 'sztuk'], noQty: false },
    { id: ZAB, name: 'ząbek', forms: ['ząbek', 'ząbki', 'ząbków'], noQty: false },
    { id: LYZ, name: 'łyżeczka', forms: ['łyżeczka', 'łyżeczki', 'łyżeczek'], noQty: false },
];
const sub = (id: number, name: string, x: Partial<IRecipeSubstitute> = {}): IRecipeSubstitute => ({
    ingredientId: id,
    name,
    mix: false,
    quantity: null,
    unitId: null,
    unit: null,
    allergens: [],
    ingredientType: { code: 'MEAT', label: 'mięso i drób' },
    skipShopping: false,
    gramsPerUnit: null,
    hasNutrition: true,
    nutrition: null,
    ...x,
});
const own = { quantity: '0,5', unitId: SZT, unit: 'sztuka' };

// Broth for 2 servings: marrow bones 165 g ⇄ pork knuckle 0,5 pc (and half and half); garlic 4 cloves ⇄ granulated 1 tsp.
const bones = new RecipeIngredientDto({
    sortOrder: 1,
    key: 'kosci',
    ingredientId: 10,
    ingredientName: 'Kości wieprzowe szpikowe',
    quantity: '165',
    unitId: G,
    unit: 'g',
    gramsPerUnit: { min: 1, max: 1 },
    substitutes: [
        sub(11, 'Golonka przednia bez skóry', own),
        sub(11, 'Golonka przednia bez skóry', { ...own, mix: true }),
        sub(12, 'Kości wołowe', { gramsPerUnit: { min: 1, max: 1 } }),
        sub(12, 'Kości wołowe', { mix: true, gramsPerUnit: { min: 1, max: 1 } }),
    ],
});
const garlic = new RecipeIngredientDto({
    sortOrder: 2,
    key: 'czosnek',
    ingredientId: 20,
    ingredientName: 'Czosnek',
    quantity: '4',
    unitId: ZAB,
    unit: 'ząbek',
    substitutes: [sub(21, 'Czosnek granulowany', { quantity: '1', unitId: LYZ, unit: 'łyżeczka' })],
});
const pick = (k: number): SubsMap => ({
    1: { ingredientId: bones.substitutes[k]!.ingredientId, mix: bones.substitutes[k]!.mix },
});
const text = (k: number | null, ratio = 1) =>
    amountText(variantAmount(bones, k == null ? null : bones.substitutes[k]!, units, ratio));

describe('wariant: części i ilości', () => {
    it('główny składnik: jedna część z ilością wiersza', () => {
        expect(variantParts(bones, null)).toEqual([
            expect.objectContaining({
                ingredientId: 10,
                quantity: '165',
                unitId: G,
                factor: 1,
                main: true,
            }),
        ]);
        expect(text(null)).toBe('165 g');
    });

    it('zamiennik z własną ilością: jego ilość i jednostka', () => {
        expect(variantParts(bones, bones.substitutes[0]!)).toEqual([
            expect.objectContaining({
                ingredientId: 11,
                quantity: '0,5',
                unitId: SZT,
                factor: 1,
                main: false,
            }),
        ]);
        expect(text(0)).toBe('0,5 sztuki');
        expect(amountText(variantAmount(garlic, garlic.substitutes[0]!, units, 1))).toBe(
            '1 łyżeczka'
        );
    });

    it('zamiennik bez własnej ilości: ilość i jednostka wiersza (jak dziś)', () => {
        expect(text(2)).toBe('165 g');
        expect(text(3)).toBe('85 + 85 g');
    });

    it('pół na pół z własną ilością: połowa głównego + połowa zamiennika, każda w swojej jednostce', () => {
        const parts = variantParts(bones, bones.substitutes[1]!);
        expect(parts.map((p) => [p.ingredientId, p.unitId, p.factor])).toEqual([
            [10, G, 0.5],
            [11, SZT, 0.5],
        ]);
        expect(text(1)).toBe('85 g + 0,25 sztuki');
    });

    it('skaluje się mnożnikiem wiersza', () => {
        expect(text(0, 2)).toBe('1 sztuka');
        expect(text(1, 2)).toBe('165 g + 0,5 sztuki');
        expect(text(0, 0.5)).toBe('0,25 sztuki');
        expect(amountText(variantAmount(garlic, garlic.substitutes[0]!, units, 2))).toBe(
            '2 łyżeczki'
        );
    });
});

describe('wariant: wszędzie ta sama ilość', () => {
    it('effectiveLines: zamiennik we własnej jednostce, pół na pół = dwie pozycje', () => {
        const [alt] = effectiveLines([bones], pick(0));
        expect(alt).toMatchObject({
            ingredientId: 11,
            quantity: '0,5',
            unitId: SZT,
            unit: 'sztuka',
        });
        expect(alt!.factor).toBeUndefined();
        const mix = effectiveLines([bones], pick(1));
        expect(mix.map((l) => [l.ingredientId, l.quantity, l.unitId, l.factor])).toEqual([
            [10, '165', G, 0.5],
            [11, '0,5', SZT, 0.5],
        ]);
    });

    it('lista zakupów: pół na pół to dwie pozycje, każda we własnej jednostce', () => {
        const items = buildShopping(effectiveLines([bones], pick(1)), units, 2);
        expect(items.map((i) => [i.name, sumText(i.sum)])).toEqual([
            ['Kości wieprzowe szpikowe', '165 g'],
            ['Golonka przednia bez skóry', '1 sztuka'],
        ]);
    });

    it('znacznik w kroku: ilość wybranego wariantu w jego jednostce', () => {
        const ctx = (subs: SubsMap, ratio = 1) => ({
            ingredients: [bones, garlic],
            units,
            ratio,
            subs,
            steps: [] as string[],
        });
        const ref = { kind: 'ing' as const, key: 'kosci', part: null };
        expect(resolveRef(ref, ctx({}))).toMatchObject({ qty: '165 g', lead: null });
        expect(resolveRef(ref, ctx(pick(0)))).toMatchObject({
            qty: '0,5 sztuki',
            lead: 'golonka przednia bez skóry',
        });
        expect(resolveRef(ref, ctx(pick(1), 2))).toMatchObject({
            qty: '165 g + 0,5 sztuki',
            lead: 'kości + golonka',
        });
        expect(resolveRef(ref, ctx(pick(3)))).toMatchObject({ qty: '85 + 85 g' });
        expect(
            resolveRef({ kind: 'ing' as const, key: 'kosci', part: '1/2' as const }, ctx(pick(0)))
        ).toMatchObject({
            qty: '0,25 sztuki',
        });
    });
});
