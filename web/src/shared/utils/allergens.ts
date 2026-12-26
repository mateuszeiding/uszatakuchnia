// Allergens at a glance (hero, cooking mode, shopping list): from the recipe rows in the chosen variant, EU list order.
// The main row has only allergens of required ingredients; one coming only from optional ones goes to its own line,
// since listing it as "contains" would rule the dish out for nothing. Against the recipe as written, an allergen a
// chosen substitute brings is "added" and one it takes away is "removed".

import type { RecipeIngredientDto } from '@/data/dtos/recipe/RecipeIngredientDto';
import {
    activeSubs,
    type EffectiveLine,
    effectiveLines,
    type SubsMap,
} from '@/shared/utils/substitutes';

export type AllergenState = 'base' | 'added' | 'removed';

export interface IAllergenItem {
    code: string;
    label: string;
    state: AllergenState;
    /** Substitute(s) that added / removed it, comma-separated. */
    by?: string;
}

export interface IAllergenSummary {
    /** From required ingredients (with removed ones still listed, struck through). */
    main: IAllergenItem[];
    /** Only in optional ingredients of the chosen variant. */
    optionalOnly: IAllergenItem[];
}

const codes = (lines: EffectiveLine[], optional: boolean) =>
    new Set(lines.filter((l) => l.optional === optional).flatMap((l) => l.allergens));

/**
 * @param keep rows to count (the shopping list leaves out what isn't bought, e.g. water).
 */
export function allergenSummary(
    items: RecipeIngredientDto[],
    subs: SubsMap,
    dict: { code: string; label: string }[],
    keep: (l: EffectiveLine) => boolean = () => true
): IAllergenSummary {
    const base = effectiveLines(items, {}).filter(keep);
    const chosen = effectiveLines(items, subs).filter(keep);
    const baseReq = codes(base, false);
    const req = codes(chosen, false);
    const opt = codes(chosen, true);

    // Each side is judged by the row that counted: "added" by the substitute's row in the chosen variant,
    // "removed" by the main row as written (keep may take one and not the other, e.g. skipShopping).
    const active = [...activeSubs(items, subs)]
        .map(([sortOrder, sub]) => {
            const ing = items.find((i) => i.sortOrder === sortOrder)!;
            // the substitute's row is the last one (a mix is main + substitute)
            const lines = effectiveLines([ing], { [sortOrder]: subs[sortOrder]! });
            const alt = lines[lines.length - 1]!;
            return { ing, sub, altKept: keep(alt), mainKept: keep(ing) };
        })
        .filter(({ ing }) => !ing.optional);
    const addedBy = (code: string) =>
        active
            .filter(({ sub, altKept }) => altKept && sub.allergens.includes(code))
            .map(({ sub }) => sub.name);
    const removedBy = (code: string) =>
        active
            .filter(
                ({ ing, sub, mainKept }) => mainKept && !sub.mix && ing.allergens.includes(code)
            )
            .map(({ sub }) => sub.name);

    const main: IAllergenItem[] = [];
    const optionalOnly: IAllergenItem[] = [];
    for (const { code, label } of dict) {
        if (req.has(code)) {
            const added = !baseReq.has(code);
            main.push(
                added
                    ? { code, label, state: 'added', by: addedBy(code).join(', ') }
                    : { code, label, state: 'base' }
            );
        } else if (baseReq.has(code)) {
            main.push({ code, label, state: 'removed', by: removedBy(code).join(', ') });
        }
        if (opt.has(code) && !req.has(code)) optionalOnly.push({ code, label, state: 'base' });
    }
    return { main, optionalOnly };
}

/** "gluten · mleko" — the allergens that are in (removed ones left out). */
export const presentLabels = (items: IAllergenItem[]) =>
    items.filter((a) => a.state !== 'removed').map((a) => a.label);

/** Shown wherever a recipe lists its allergens, also when the list is empty: entered data can be incomplete. */
export const ALLERGY_NOTICE =
    'Masz alergię? Sprawdź etykiety wszystkich składników. Ta lista może być niepełna.';
