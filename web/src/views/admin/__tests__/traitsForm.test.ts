import { expect, it } from 'vitest';

import { formFromIngredient, toPayload } from '../ingredientForm';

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
