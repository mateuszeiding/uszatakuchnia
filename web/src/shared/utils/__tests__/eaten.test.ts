import { describe, expect, it } from 'vitest';

import {
    eatenChip,
    eatenTag,
    fatGoesTo,
    parsePart,
    strainedNames,
    topStrained,
    wholeNames,
} from '../eaten';
import { isUnreliable } from '../nutrition';
import { variantNutrition } from '../substitutes';

import {
    type IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IRecipeNutrition } from '@/shared/utils/nutrition';

const share = (kcal: number, x: Partial<IRecipeNutrition> = {}): IRecipeNutrition => ({
    perPortion: kcal ? { kcal: { min: kcal, max: kcal } } : {},
    missing: [],
    incomplete: {},
    kcalRaw: kcal,
    ...x,
});
const strainedShare = (name: string, kcal: number): IRecipeNutrition => ({
    perPortion: {},
    missing: [],
    strained: [{ name, kcal }],
    kcalRaw: kcal,
    kcalStrained: kcal,
});
const sub = (id: number, name: string, nutrition: IRecipeNutrition): IRecipeSubstitute => ({
    ingredientId: id,
    name,
    mix: false,
    allergens: [],
    ingredientType: { code: 'MEAT', label: 'mięso' },
    skipShopping: false,
    gramsPerUnit: null,
    hasNutrition: true,
    nutrition,
});

describe('znaczniki i chip', () => {
    it('(odcedzany) / (wchłania się ok. n%) / nic dla całości', () => {
        expect(eatenTag(0)).toBe('(odcedzany)');
        expect(eatenTag(15)).toBe('(wchłania się ok. 15%)');
        expect(eatenTag(100)).toBeNull();
        expect(eatenChip(0)).toBe('odcedzany — nie wliczamy');
        expect(eatenChip(20)).toBe('zjadamy ok. 20%');
        expect(eatenChip(100)).toBeNull();
    });

    it('część: pełne procenty 1–99', () => {
        expect(parsePart('15')).toBe(15);
        expect(parsePart(' 7 % ')).toBe(7);
        expect(parsePart('0')).toBeNull();
        expect(parsePart('100')).toBeNull();
        expect(parsePart('1,5')).toBeNull();
        expect(parsePart('')).toBeNull();
    });

    it('tłuszcz przechodzi do wywaru (zupa), sosu (sos) albo potrawy', () => {
        expect(fatGoesTo([{ id: 1, label: 'zupa', icon: 'zupa' }])).toEqual({
            where: 'wywaru',
            soup: true,
        });
        expect(fatGoesTo([{ id: 2, label: 'sos', icon: 'sos' }]).where).toBe('sosu');
        expect(fatGoesTo([{ id: 3, label: 'danie główne', icon: 'glowne' }]).where).toBe('potrawy');
        expect(fatGoesTo(undefined).where).toBe('potrawy');
    });
});

describe('niemiarodajne', () => {
    it('próg: odcedzane > 50% kcal z surowych', () => {
        expect(isUnreliable(100, 50)).toBe(false);
        expect(isUnreliable(100, 51)).toBe(true);
        expect(isUnreliable(0, 0)).toBe(false);
    });

    it('największe odcedzane wg kcal, bez powtórek; lista w kolejności przepisu', () => {
        const n: IRecipeNutrition = {
            perPortion: {},
            missing: [],
            strained: [
                { name: 'Kombu', kcal: 5 },
                { name: 'Kości', kcal: 300 },
                { name: 'Łapki', kcal: 120 },
                { name: 'Kości', kcal: 50 },
                { name: 'Korpus', kcal: 200 },
            ],
        };
        expect(topStrained(n)).toEqual(['Kości', 'Korpus', 'Łapki']);
        expect(strainedNames(n)).toEqual(['Kombu', 'Kości', 'Łapki', 'Korpus']);
    });

    it('wariant z zamiennikiem liczy próg od nowa; zamiennik odcedzanego zostaje odcedzany', () => {
        const bones = new RecipeIngredientDto({
            sortOrder: 1,
            ingredientId: 1,
            ingredientName: 'Golonka',
            eatenPct: 0,
            nutrition: strainedShare('Golonka', 400),
            substitutes: [sub(2, 'Kości', strainedShare('Kości', 100))],
        });
        const soy = new RecipeIngredientDto({
            sortOrder: 2,
            ingredientId: 3,
            ingredientName: 'Sos sojowy',
            nutrition: share(150),
        });
        const base = variantNutrition([bones, soy], {}, null);
        expect(base).toBeNull(); // no choice → the API's nutrition (here null)

        const swapped = variantNutrition(
            [bones, soy],
            { 1: { ingredientId: 2, mix: false } },
            null
        )!;
        expect(swapped.strained).toEqual([{ name: 'Kości', kcal: 100 }]);
        expect(swapped.kcalRaw).toBe(250);
        expect(swapped.kcalStrained).toBe(100);
        expect(swapped.unreliable).toBe(false);

        const heavy = new RecipeIngredientDto({
            ...soy,
            sortOrder: 3,
            substitutes: [sub(4, 'Woda', share(0))],
        });
        const allStrained = variantNutrition(
            [bones, heavy],
            { 3: { ingredientId: 4, mix: false } },
            null
        )!;
        expect(allStrained.unreliable).toBe(true);
        expect(allStrained.perPortion).toEqual({});
    });

    it('„wliczają się tylko”: wiersze 100% z danymi, w wariancie', () => {
        const items = [
            new RecipeIngredientDto({
                sortOrder: 1,
                ingredientName: 'Kości',
                eatenPct: 0,
                nutrition: strainedShare('Kości', 300),
            }),
            new RecipeIngredientDto({
                sortOrder: 2,
                ingredientId: 5,
                ingredientName: 'Sos sojowy',
                nutrition: share(20),
                substitutes: [sub(6, 'Tamari', share(25))],
            }),
            new RecipeIngredientDto({
                sortOrder: 3,
                ingredientName: 'Olej',
                eatenPct: 15,
                nutrition: share(100),
            }),
            new RecipeIngredientDto({ sortOrder: 4, ingredientName: 'Sól', nutrition: share(0) }),
        ];
        expect(wholeNames(items, {})).toEqual(['Sos sojowy']);
        expect(wholeNames(items, { 2: { ingredientId: 6, mix: false } })).toEqual(['Tamari']);
    });
});
