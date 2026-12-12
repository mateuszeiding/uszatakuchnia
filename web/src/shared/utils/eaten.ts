// "Ile z tego zjadamy" on a recipe row: 100 = all (default), 0 = strained (bones, bay leaf), 1–99 = a part
// (deep-frying oil). Only the macros and the portion weight hint use it; the shopping list and allergens don't.
// The API does the sums and decides "niemiarodajne" (services/nutrition.go); here only the words.

import type { RecipeIngredientDto } from '@/data/dtos/recipe/RecipeIngredientDto';
import type { ITaxonomyValue } from '@/data/dtos/taxonomy/DictionariesDto';
import type { IRecipeNutrition } from '@/shared/utils/nutrition';
import { chosenSub, optionName, type SubsMap } from '@/shared/utils/substitutes';

export const EATEN_ALL = 100;
export const EATEN_STRAINED = 0;
/** Quick picks for a part (deep-frying: breading takes up 10–20% of the oil). */
export const EATEN_QUICK = [10, 15, 20];

export const isStrained = (pct: number) => pct <= EATEN_STRAINED;
export const isPart = (pct: number) => pct > EATEN_STRAINED && pct < EATEN_ALL;

/** Marker after the name on the ingredient list (same style as "(opcjonalnie)"); null = eaten whole. */
export function eatenTag(pct: number): string | null {
    if (isStrained(pct)) return '(odcedzany)';
    if (isPart(pct)) return `(wchłania się ok. ${pct}%)`;
    return null;
}

/** Chip under the form row; null = eaten whole (no chip). */
export function eatenChip(pct: number): string | null {
    if (isStrained(pct)) return 'odcedzany — nie wliczamy';
    if (isPart(pct)) return `zjadamy ok. ${pct}%`;
    return null;
}

/** A part typed in the form: whole percent 1–99, otherwise null. */
export function parsePart(raw: string): number | null {
    const s = raw.trim().replace(/%$/, '').trim();
    if (!/^\d{1,2}$/.test(s)) return null;
    const n = Number(s);
    return n >= 1 && n <= 99 ? n : null;
}

/** "wywaru" for a soup, "sosu" for a sauce, otherwise "potrawy": where the fat goes. */
export function fatGoesTo(dish: ITaxonomyValue[] | undefined): { where: string; soup: boolean } {
    const icons = (dish ?? []).map((d) => d.icon);
    if (icons.includes('zupa')) return { where: 'wywaru', soup: true };
    if (icons.includes('sos')) return { where: 'sosu', soup: false };
    return { where: 'potrawy', soup: false };
}

/** Strained names without repeats, in recipe order. */
export const strainedNames = (n: IRecipeNutrition) => [
    ...new Set((n.strained ?? []).map((s) => s.name)),
];

/** The largest strained rows by raw kcal (the "niemiarodajne" explanation), names without repeats. */
export function topStrained(n: IRecipeNutrition, count = 3): string[] {
    const kcal = new Map<string, number>();
    for (const s of n.strained ?? []) kcal.set(s.name, (kcal.get(s.name) ?? 0) + s.kcal);
    return [...kcal.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, count)
        .map(([name]) => name);
}

/** Rows that count whole in the chosen variant (the "Wliczają się tylko…" line): eaten 100%, with data. */
export function wholeNames(items: RecipeIngredientDto[], subs: SubsMap): string[] {
    const out: string[] = [];
    for (const ing of items) {
        if (ing.eatenPct !== EATEN_ALL) continue;
        const sub = chosenSub(ing, subs);
        const n = sub ? sub.nutrition : ing.nutrition;
        if (!n || !Object.keys(n.perPortion).length) continue;
        const name = optionName(ing, sub);
        if (!out.includes(name)) out.push(name);
    }
    return out;
}

/** A capital first letter (names come lower case from the dictionary or not). */
export const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
