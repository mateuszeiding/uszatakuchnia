// A recipe in the chosen variant for the rules: which ingredients count, and what a swap changes.

import {
    allergenNames,
    dishAllergens,
    dishDiets,
    type IDishAllergens,
    type ITraitItem,
} from './rules';

import type {
    IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import { chosenSub, lowerFirst, type SubsMap } from '@/shared/utils/substitutes';

export interface IDishItem extends ITraitItem {
    /** The row's main ingredient when this one stands in for it. */
    was: string | null;
    mix: boolean;
}

const rowItems = (ing: RecipeIngredientDto, sub: IRecipeSubstitute | null): IDishItem[] => {
    const { optional } = ing;
    const main = { name: ing.ingredientName, optional, traits: ing.traits, was: null, mix: false };
    if (!sub) return [main];
    const alt = {
        name: sub.name,
        optional,
        traits: sub.traits,
        was: ing.ingredientName,
        mix: sub.mix,
    };
    return sub.mix ? [main, alt] : [alt];
};

export const dishItems = (rows: RecipeIngredientDto[], subs: SubsMap): IDishItem[] =>
    rows.flatMap((ing) => rowItems(ing, chosenSub(ing, subs)));

/** "zamiana: Oliwa z oliwek → Masło" */
export const swapNote = (i: IDishItem) =>
    `${i.was} → ${i.mix ? `pół na pół z: ${lowerFirst(i.name)}` : i.name}`;

/** Codes that `b` is sure to contain and `a` isn't. One that only an optional ingredient had counts as new once a
 *  required one has it: leaving the optional ingredient out no longer helps. */
export const addedAllergens = (a: IDishAllergens, b: IDishAllergens) =>
    b.contains
        .filter((x) => !a.contains.some((y) => y.code === x.code && (!y.optional || x.optional)))
        .map((x) => x.code);
const goneAllergens = (a: IDishAllergens, b: IDishAllergens) =>
    a.contains.filter((x) => !b.contains.some((y) => y.code === x.code)).map((x) => x.code);

export interface ISwapWarning {
    title: string;
    text: string;
}

/** What choosing `sub` in `row` does to the dish with the other choices as they are; before the choice is made. */
export function swapWarnings(
    rows: RecipeIngredientDto[],
    subs: SubsMap,
    row: RecipeIngredientDto,
    sub: IRecipeSubstitute
): ISwapWarning[] {
    const others = { ...subs };
    delete others[row.sortOrder];
    const now = dishItems(rows, others);
    const next = dishItems(rows, {
        ...others,
        [row.sortOrder]: { ingredientId: sub.ingredientId, mix: sub.mix },
    });
    const [a, b] = [dishAllergens(now), dishAllergens(next)];
    const [d, e] = [dishDiets(now), dishDiets(next)];
    const out: ISwapWarning[] = [];

    const added = addedAllergens(a, b);
    if (added.length) out.push({ title: 'Dodaje alergen', text: allergenNames(added) });
    const may = b.may.find((x) => x.name === sub.name);
    if (may)
        out.push({
            title: 'Może zawierać',
            text: `${allergenNames(may.codes)}. Sprawdź etykietę.`,
        });
    const unknown = b.unknown.find((x) => x.name === sub.name);
    if (unknown)
        out.push({
            title: 'Nie wiadomo',
            text: unknown.codes
                ? `nie sprawdziliśmy: ${allergenNames(unknown.codes)}`
                : 'brak danych o alergenach',
        });
    const lost = d.filter((x, k) => x.verdict === 'yes' && e[k]!.verdict !== 'yes');
    if (lost.length)
        out.push({ title: 'Danie nie będzie już', text: lost.map((x) => x.label).join(', ') });
    return out;
}

/** For the screen reader after a swap; '' = allergens and diets stayed the same. */
export function changeText(before: ITraitItem[], after: ITraitItem[]): string {
    const [a, b] = [dishAllergens(before), dishAllergens(after)];
    const [d, e] = [dishDiets(before), dishDiets(after)];
    const risk = (x: IDishAllergens, k: 'may' | 'unknown') => [
        ...new Set(x[k].flatMap((m) => m.codes ?? ['*'])),
    ];
    const newRisk = (k: 'may' | 'unknown') => {
        const old = risk(a, k);
        return risk(b, k).filter((c) => !old.includes(c));
    };
    const unknown = newRisk('unknown');
    const parts = [
        ['Doszło w alergenach', allergenNames(addedAllergens(a, b))],
        ['Ubyło w alergenach', allergenNames(goneAllergens(a, b))],
        ['Może teraz zawierać', allergenNames(newRisk('may'))],
        [
            'Nie wiadomo',
            unknown.includes('*') ? 'brak danych o alergenach zamiennika' : allergenNames(unknown),
        ],
        [
            'Danie już nie jest',
            d
                .filter((x, k) => x.verdict === 'yes' && e[k]!.verdict !== 'yes')
                .map((x) => x.label)
                .join(', '),
        ],
        [
            'Danie jest teraz',
            e
                .filter((x, k) => x.verdict === 'yes' && d[k]!.verdict !== 'yes')
                .map((x) => x.label)
                .join(', '),
        ],
    ];
    return parts
        .filter(([, text]) => text)
        .map(([title, text]) => `${title}: ${text}.`)
        .join(' ');
}
