import { describe, expect, it } from 'vitest';

import { allergenSummary, presentLabels } from '../allergens';

import {
    type IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';

const DICT = [
    { code: 'GLUTEN', label: 'gluten' },
    { code: 'EGGS', label: 'jaja' },
    { code: 'MILK', label: 'mleko' },
    { code: 'CELERY', label: 'seler' },
];

const sub = (ingredientId: number, name: string, allergens: string[], mix = false) =>
    ({
        ingredientId,
        name,
        mix,
        allergens,
        ingredientType: { code: 'OTHER', label: 'inne' },
        skipShopping: false,
        gramsPerUnit: null,
        hasNutrition: false,
        nutrition: null,
    }) as IRecipeSubstitute;

const row = (sortOrder: number, allergens: string[], more: Partial<RecipeIngredientDto> = {}) =>
    new RecipeIngredientDto({ sortOrder, ingredientId: 100 + sortOrder, allergens, ...more });

// tagliatelle (gluten), parmesan (milk), celery (optional), water (not bought)
const items = [
    row(1, ['GLUTEN'], {
        substitutes: [
            sub(21, 'makaron z soczewicy', []),
            sub(22, 'makaron jajeczny', ['GLUTEN', 'EGGS'], true),
        ],
    }),
    row(2, ['MILK'], { substitutes: [sub(31, 'grana padano', ['MILK', 'EGGS'])] }),
    row(3, ['CELERY'], { optional: true }),
    row(4, ['MILK'], { skipShopping: true }),
];

describe('allergenSummary', () => {
    it('recipe as written: required in the main row, optional-only apart, EU order', () => {
        const s = allergenSummary(items, {}, DICT);
        expect(s.main).toEqual([
            { code: 'GLUTEN', label: 'gluten', state: 'base' },
            { code: 'MILK', label: 'mleko', state: 'base' },
        ]);
        expect(s.optionalOnly.map((a) => a.label)).toEqual(['seler']);
    });

    it('substitutes: added and removed against the recipe, with the substitute names', () => {
        const s = allergenSummary(
            items,
            { 1: { ingredientId: 21, mix: false }, 2: { ingredientId: 31, mix: false } },
            DICT
        );
        expect(s.main).toEqual([
            { code: 'GLUTEN', label: 'gluten', state: 'removed', by: 'makaron z soczewicy' },
            { code: 'EGGS', label: 'jaja', state: 'added', by: 'grana padano' },
            { code: 'MILK', label: 'mleko', state: 'base' },
        ]);
        expect(presentLabels(s.main)).toEqual(['jaja', 'mleko']);
    });

    it('half and half keeps the main allergens', () => {
        const s = allergenSummary(items, { 1: { ingredientId: 22, mix: true } }, DICT);
        expect(s.main.find((a) => a.code === 'GLUTEN')?.state).toBe('base');
        expect(s.main.find((a) => a.code === 'EGGS')).toMatchObject({
            state: 'added',
            by: 'makaron jajeczny',
        });
    });

    it('an allergen in a required and an optional row is only in the main row', () => {
        const s = allergenSummary([...items, row(5, ['CELERY'])], {}, DICT);
        expect(s.main.map((a) => a.code)).toContain('CELERY');
        expect(s.optionalOnly).toEqual([]);
    });

    it('only optional ones: empty main row', () => {
        const s = allergenSummary([row(3, ['CELERY'], { optional: true })], {}, DICT);
        expect(s.main).toEqual([]);
        expect(s.optionalOnly.map((a) => a.code)).toEqual(['CELERY']);
    });

    it('a row filter (shopping list: only what is bought)', () => {
        const s = allergenSummary(
            [row(1, ['GLUTEN']), row(4, ['MILK'], { skipShopping: true })],
            {},
            DICT,
            (l) => !l.skipShopping
        );
        expect(s.main.map((a) => a.code)).toEqual(['GLUTEN']);
    });
});

describe('allergenSummary with a row filter and substitutes', () => {
    it('a bought substitute of a skipped main row still names its source', () => {
        const water = row(9, [], { skipShopping: true, substitutes: [sub(91, 'mleko', ['MILK'])] });
        const s = allergenSummary(
            [water],
            { 9: { ingredientId: 91, mix: false } },
            DICT,
            (l) => !l.skipShopping
        );
        expect(s.main).toEqual([{ code: 'MILK', label: 'mleko', state: 'added', by: 'mleko' }]);
    });
});
