import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { traitImpact } from '../impact';
import { byId, type ITraitNode, resolveTraits } from '../inherit';

const { tree, resolved } = JSON.parse(readFileSync('../traits/testdata/resolve.json', 'utf8')) as {
    tree: ITraitNode[];
    resolved: Record<string, unknown>;
};

it.each(Object.keys(resolved))('resolves ingredient %s like the API', (id) => {
    expect(resolveTraits(byId(tree), Number(id))).toEqual(resolved[id]);
});

describe('traitImpact', () => {
    const all = byId(tree);
    const dish = (name: string, id: number) => ({
        name,
        items: [
            {
                ingredientId: id,
                name: all.get(id)!.name,
                optional: false,
                traits: resolveTraits(all, id),
            },
        ],
    });
    const recipes = [dish('Makaron', 3), dish('Pizza', 4)];
    const hard = all.get(2)!;

    it('lists varieties that change, those with their own value and the recipes', () => {
        const edited = {
            ...hard,
            ownTraits: { ...hard.ownTraits, allergens: { eggs: 'contains', nuts: 'no' } as const },
        };
        expect(traitImpact(tree, edited, recipes)).toEqual({
            changes: [{ trait: 'jaja', from: 'może zawierać', to: 'zawiera' }],
            varieties: [{ name: 'Ser twardy wegański', text: 'jaja: zawiera' }],
            kept: [{ name: 'Parmezan', text: 'jaja: nie zawiera' }],
            recipes: [{ name: 'Pizza', text: 'dojdzie „zawiera: jaja”' }],
        });
    });

    it('says which diets a recipe loses', () => {
        const edited = {
            ...all.get(4)!,
            ownTraits: { ...all.get(4)!.ownTraits, lactose: 'traces' as const },
        };
        expect(traitImpact(tree, edited, recipes).recipes).toEqual([
            { name: 'Pizza', text: 'straci „bez laktozy”' },
        ]);
    });

    it('is empty when nothing further changes', () => {
        const i = traitImpact(tree, { ...hard, ownTraits: { ...hard.ownTraits } }, recipes);
        expect([i.changes, i.varieties, i.recipes]).toEqual([[], [], []]);
    });
});
