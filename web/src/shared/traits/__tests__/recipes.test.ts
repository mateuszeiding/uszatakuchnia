// The real recipes (content/recipes) with the real ingredient data: what the owner expects to see on the page.
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { changeText, dishItems, swapWarnings } from '../dish';
import { byId, type ITraitNode, resolveTraits } from '../inherit';
import { ALLERGENS, dishAllergens, dishDiets, whyText } from '../rules';

import type { IOwnTraits } from '@/data/dtos/ingredients/TraitsDto';
import {
    type IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';

type Lists = { contains: string[]; may: string[]; unknown: string[] };
type FileItem = {
    name: string;
    parent: string | null;
    own: (Omit<IOwnTraits, 'allergens'> & { allergens?: Lists }) | null;
};
type FileRow = { ingredient: string; optional?: boolean; substitutes?: Sub[] };
type Sub = { ingredient: string; mix?: boolean };

const read = (path: string) => JSON.parse(readFileSync(`../content/${path}`, 'utf8'));
const items: FileItem[] = read('ingredients/2026-12-26-cechy.json').items;
const idOf = (name: string) => {
    const i = items.findIndex((x) => x.name === name);
    if (i < 0) throw new Error(`no traits for ${name}`);
    return i + 1;
};
const own = ({ own: o }: FileItem): IOwnTraits => {
    if (!o) return { allergens: {} };
    const { allergens: a, ...rest } = o;
    const state = (c: string) =>
        (['contains', 'may', 'unknown'] as const).find((s) => a?.[s].includes(c)) ?? 'no';
    return {
        ...rest,
        allergens: a ? Object.fromEntries(ALLERGENS.map(({ code }) => [code, state(code)])) : {},
    };
};
const tree = byId(
    items.map(
        (i): ITraitNode => ({
            id: idOf(i.name),
            parentId: i.parent ? idOf(i.parent) : null,
            name: i.name,
            ownTraits: own(i),
        })
    )
);
const traits = (name: string) => resolveTraits(tree, idOf(name));

const recipe = (slug: string) =>
    (read(`recipes/${slug}.json`).ingredients as FileRow[]).map(
        (r, k) =>
            new RecipeIngredientDto({
                sortOrder: k + 1,
                ingredientId: idOf(r.ingredient),
                ingredientName: r.ingredient,
                optional: !!r.optional,
                traits: traits(r.ingredient),
                substitutes: (r.substitutes ?? []).map(
                    (s) =>
                        ({
                            ingredientId: idOf(s.ingredient),
                            name: s.ingredient,
                            mix: !!s.mix,
                            traits: traits(s.ingredient),
                        }) as IRecipeSubstitute
                ),
            })
    );
const dietsOf = (slug: string) =>
    Object.fromEntries(dishDiets(dishItems(recipe(slug), {})).map((d) => [d.code, d]));
const verdicts = (slug: string) =>
    Object.fromEntries(Object.entries(dietsOf(slug)).map(([k, d]) => [k, d.verdict]));

describe('diets of the published recipes', () => {
    it('spaghetti: not vegetarian because of Pecorino Romano', () => {
        const d = dietsOf('spaghetti-allubriaco').vegetarian!;
        expect(d.verdict).toBe('no');
        expect(whyText(d)).toBe('Pecorino Romano (podpuszczka zwierzęca, opcjonalny)');
    });
    it('pizza: vegan', () => {
        expect(verdicts('ciasto-na-pizze-ny-style')).toEqual({
            vegetarian: 'yes',
            vegan: 'yes',
            gluten_free: 'no',
            lactose_free: 'yes',
        });
    });
    it('buns: vegetarian, not vegan', () => {
        expect(verdicts('bulki-do-hamburgerow')).toMatchObject({ vegetarian: 'yes', vegan: 'no' });
    });
    it('chicken: lactose-free', () => {
        expect(verdicts('kurczak-5-smakow-z-warzywami').lactose_free).toBe('yes');
    });
    it('leczo: gluten not known', () => {
        expect(verdicts('leczo').gluten_free).toBe('unknown');
    });
});

describe('swaps', () => {
    const pizza = recipe('ciasto-na-pizze-ny-style');
    const oil = pizza.find((r) => r.ingredientName === 'Oliwa z oliwek')!;
    const butter = (mix: boolean) =>
        ({
            ingredientId: idOf('Masło'),
            name: 'Masło',
            mix,
            traits: traits('Masło'),
        }) as IRecipeSubstitute;
    oil.substitutes = [butter(false), butter(true)];
    const choice = (mix: boolean) => ({ [oil.sortOrder]: { ingredientId: idOf('Masło'), mix } });

    it.each([false, true])('butter in the pizza warns before the choice (mix: %s)', (mix) => {
        expect(swapWarnings(pizza, {}, oil, butter(mix))).toEqual([
            { title: 'Dodaje alergen', text: 'mleko' },
            { title: 'Danie nie będzie już', text: 'wegańskie, bez laktozy' },
        ]);
        // the row's own choice doesn't hide its warning
        expect(swapWarnings(pizza, choice(mix), oil, butter(mix))).toHaveLength(2);
    });

    it('milk only in an optional ingredient does not hide milk added to a required one', () => {
        const cheese = pizza.find((r) => r !== oil)!;
        const own = { traits: cheese.traits, optional: cheese.optional };
        Object.assign(cheese, { traits: traits('Masło'), optional: true });
        expect(swapWarnings(pizza, {}, oil, butter(false))[0]).toEqual({
            title: 'Dodaje alergen',
            text: 'mleko',
        });
        const [a, b] = [dishItems(pizza, {}), dishItems(pizza, choice(false))];
        expect(changeText(a, b)).toContain('Doszło w alergenach: mleko.');
        // still in the optional one, so it isn't gone
        expect(changeText(b, a)).not.toContain('mleko');
        Object.assign(cheese, own);
    });

    it('counts both halves of a mix', () => {
        const names = dishItems(pizza, choice(true)).map((i) => [i.name, i.was]);
        expect(names).toContainEqual(['Oliwa z oliwek', null]);
        expect(names).toContainEqual(['Masło', 'Oliwa z oliwek']);
    });

    it('tells the screen reader what changed, both ways', () => {
        const [a, b] = [dishItems(pizza, {}), dishItems(pizza, choice(false))];
        expect(changeText(a, b)).toBe(
            'Doszło w alergenach: mleko. Danie już nie jest: wegańskie, bez laktozy.'
        );
        expect(changeText(b, a)).toBe(
            'Ubyło w alergenach: mleko. Danie jest teraz: wegańskie, bez laktozy.'
        );
        expect(changeText(a, a)).toBe('');
    });

    it('takes the other chosen swaps into account', () => {
        const flour = pizza.find((r) => r !== oil)!;
        const ghee = { ...butter(false), ingredientId: 9999, name: 'Masło klarowane' };
        flour.substitutes = [ghee];
        const subs = { [flour.sortOrder]: { ingredientId: 9999, mix: false } };
        expect(swapWarnings(pizza, subs, oil, butter(false))).toEqual([]);
        flour.substitutes = [];
    });
});

it('every recipe ingredient has some data', () => {
    for (const slug of ['leczo', 'spaghetti-allubriaco', 'kurczak-5-smakow-z-warzywami'])
        expect(
            dishAllergens(dishItems(recipe(slug), {})).unknown.filter((u) => u.codes === null)
        ).toEqual([]);
});
