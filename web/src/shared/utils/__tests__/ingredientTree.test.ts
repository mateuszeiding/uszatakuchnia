import { describe, expect, it } from 'vitest';

import { parseVarieties, pathLabel, pathOf, searchIngredients, treeRows } from '../ingredientTree';

import { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';

const ing = (id: number, name: string, parentId: number | null = null) =>
    new IngredientDto({ id, name, parentId });
const all = [
    ing(1, 'ziemniaki'),
    ing(2, 'ziemniaki mączyste (typ C)', 1),
    ing(3, 'ziemniaki Bryza', 2),
    ing(4, 'ziemniaki sałatkowe (typ A)', 1),
    ing(5, 'cebula'),
    ing(6, 'cebula czerwona', 5),
    ing(7, 'dymka'),
    ing(8, 'por'),
    ing(9, 'por zimowy', 8),
];
const byId = (id: number) => all.find((i) => i.id === id)!;

it('path and its label skip the repeated beginning', () => {
    expect(pathOf(3, all).map((i) => i.id)).toEqual([1, 2, 3]);
    expect(pathLabel(pathOf(3, all))).toBe('ziemniaki › mączyste (typ C) › Bryza');
    expect(pathOf(null, all)).toEqual([]);
});

it('a loop in the data does not hang the path', () => {
    expect(pathOf(1, [ing(1, 'a', 2), ing(2, 'b', 1)])).toHaveLength(2);
});

describe('treeRows', () => {
    const show = (opened: number[], q?: string) =>
        treeRows(all, new Set(opened), q ? (i) => i.name.includes(q) : null).map(
            (r) => `${r.level}:${r.ing.id}${r.open ? '+' : ''}`
        );
    it('starts closed and opens a branch', () => {
        expect(show([])).toEqual(['1:5', '1:7', '1:8', '1:1']);
        expect(show([1])).toEqual(['1:5', '1:7', '1:8', '1:1+', '2:2', '2:4']);
        // an open child of a closed parent stays hidden
        expect(show([2])).toEqual(['1:5', '1:7', '1:8', '1:1']);
    });
    it('a search opens the way to a hit', () => {
        expect(show([], 'Bryza')).toEqual(['1:1+', '2:2+', '3:3']);
        expect(show([], 'nic')).toEqual([]);
    });
    it('a hit keeps its varieties within reach', () => {
        expect(show([], 'mączyste')).toEqual(['1:1+', '2:2']);
        expect(show([2], 'mączyste')).toEqual(['1:1+', '2:2+', '3:3']);
    });
});

it('general ingredients come first, then kinds, then varieties', () => {
    const found = searchIngredients(all, 'ZIEMN', 10);
    expect(found.map((o) => [o.ing.id, o.under])).toEqual([
        [1, ''],
        [2, 'ziemniaki'],
        [4, 'ziemniaki'],
        [3, 'mączyste (typ C)'],
    ]);
    expect(searchIngredients(all, 'maczyste', 10)).toHaveLength(1);
    expect(searchIngredients(all, 'ziemn', 2)).toHaveLength(2);
});

describe('parseVarieties', () => {
    const parse = (text: string, parent = 5, prefix = true) =>
        parseVarieties(text, byId(parent), all, prefix).map((l) => `${l.name}|${l.state}`);

    it('adds the general name in front and splits the description', () => {
        const [a, b] = parseVarieties('biała - do sałatek\n\n  srebrna ', byId(5), all, true);
        expect(a).toMatchObject({ name: 'cebula biała', summary: 'do sałatek', state: 'new' });
        expect(b).toMatchObject({ name: 'cebula srebrna', summary: '' });
        // a hyphen inside a word doesn't split
        expect(parse('słodko-ostra')).toEqual(['cebula słodko-ostra|new']);
        expect(parse('cebula biała')).toEqual(['cebula biała|new']);
        expect(parse('szalotka', 5, false)).toEqual(['szalotka|new']);
        expect(parse('Gracja', 2)).toEqual(['ziemniaki Gracja|new']);
    });
    it('skips what is repeated or already placed', () => {
        expect(parse('biała\nBiała\nczerwona\nziemniaki Bryza\ncebula')).toEqual([
            'cebula biała|new',
            'cebula Biała|repeated',
            'cebula czerwona|here',
            'ziemniaki Bryza|elsewhere',
            'cebula|above',
        ]);
    });
    it('offers to move a loose ingredient only when it fits', () => {
        expect(parse('dymka')).toEqual(['dymka|loose']);
        expect(parse('por')).toEqual(['por|loose']);
        expect(parse('por', 2)).toEqual(['por|deep']);
    });
    it('marks a description over the limit', () => {
        expect(parseVarieties(`x - ${'a'.repeat(161)}`, byId(5), all, true)[0]!.tooLong).toBe(true);
        expect(parseVarieties(`x - ${'a'.repeat(160)}`, byId(5), all, true)[0]!.tooLong).toBe(
            false
        );
    });
});
