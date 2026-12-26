import type { ITraits } from '@/data/dtos/ingredients/TraitsDto';
import { ALLERGENS, type ITraitItem } from '@/shared/traits/rules';

/** Checked ingredient, plant, without any allergen; `more` changes what the test is about. */
export const checked = (
    allergens: ITraits['allergens'] = {},
    more: Partial<ITraits> = {}
): ITraits => ({
    allergens: {
        ...Object.fromEntries(ALLERGENS.map((a) => [a.code, 'no' as const])),
        ...allergens,
    },
    origin: ['plant'],
    animalRennet: 'unknown',
    lactose: 'no',
    ...more,
});

/** Removes codes: not checked. */
export const without = (t: ITraits, ...codes: string[]): ITraits => ({
    ...t,
    allergens: Object.fromEntries(Object.entries(t.allergens).filter(([c]) => !codes.includes(c))),
});

export const item = (name: string, traits: ITraits, optional = false): ITraitItem => ({
    name,
    traits,
    optional,
});
