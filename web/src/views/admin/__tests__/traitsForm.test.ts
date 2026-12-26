import { expect, it } from 'vitest';

import { formFromIngredient, inheritedStat, toPayload, validateForm } from '../ingredientForm';

import { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';

it('sends only the ingredient’s own traits; inherited ones stay inherited', () => {
    const ing = new IngredientDto({
        name: 'Parmezan',
        allergens: ['milk'],
        ownTraits: { allergens: { eggs: 'no' }, origin: null, animalRennet: 'yes' },
        traits: {
            allergens: { milk: 'contains', eggs: 'no' },
            origin: null,
            animalRennet: 'yes',
            lactose: 'traces',
        },
    });
    const form = formFromIngredient(ing);
    const sent = JSON.parse(JSON.stringify(toPayload(form, null)));
    expect(sent.traits).toEqual({ allergens: { eggs: 'no' }, origin: null, animalRennet: 'yes' });
    expect(sent).not.toHaveProperty('allergens');

    // "cofnij" = the key is gone, not null
    form.traits.origin = undefined;
    delete form.traits.allergens.eggs;
    const back = JSON.parse(JSON.stringify(toPayload(form, null)));
    expect(back.traits).toEqual({ allergens: {}, animalRennet: 'yes' });

    // the form edits a copy
    expect(ing.ownTraits.allergens).toEqual({ eggs: 'no' });
});

it('a new ingredient knows nothing', () => {
    expect(formFromIngredient().traits).toEqual({ allergens: {} });
});

it('stats: empty = inherited, zero and "nie wiadomo" are own values', () => {
    const ing = new IngredientDto({
        name: 'Pecorino',
        ownStats: { salt: 4.8, umami: null, heat: 0 },
    });
    const form = formFromIngredient(ing);
    expect(form.stats.salt).toEqual({ value: '4,8', unknown: false });
    expect(toPayload(form, null).stats).toEqual({ salt: 4.8, umami: null, heat: 0 });

    form.stats.salt.value = '';
    form.stats.acid.value = 'x';
    expect(validateForm(form, null)['stats.acid']).toBeTruthy();
    form.stats.acid.value = '0,3';
    expect(toPayload(form, null).stats).toEqual({ umami: null, heat: 0, acid: 0.3 });

    const above = [
        { name: 'Ser twardy', ownStats: { salt: null } },
        { name: 'Ser', ownStats: { salt: 2, heat: 0 } },
    ];
    expect(inheritedStat(above, 'salt')).toEqual({ value: null, from: 'Ser twardy' });
    expect(inheritedStat(above, 'heat')).toEqual({ value: 0, from: 'Ser' });
    expect(inheritedStat(above, 'fat')).toBeNull();
});
