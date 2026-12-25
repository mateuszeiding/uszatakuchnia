import { describe, expect, it } from 'vitest';

import {
    comparedFacts,
    findVarieties,
    holds,
    inlineName,
    recipeSays,
    shortName,
    sortKinds,
    substituteGroups,
    varietyNames,
    varietyPlace,
} from '../knowledgeTree';

import type {
    IKnowledgeFrom,
    IKnowledgeNode,
    IKnowledgeVariety,
} from '@/data/dtos/knowledge/KnowledgeDto';

const node = (id: number, name: string, over: Partial<IKnowledgeNode> = {}): IKnowledgeNode => ({
    id,
    name,
    about: null,
    slug: null,
    facts: [],
    children: [],
    ...over,
});
const facts = (...names: string[]) => names.map((name) => ({ name, value: 'x', note: null }));

describe('shortName', () => {
    it.each([
        ['ziemniaki mączyste (typ C)', 'ziemniaki', 'mączyste (typ C)'],
        ['Ziemniaki Bryza', 'ziemniaki', 'Bryza'],
        ['szalotka', 'cebula', 'szalotka'],
        ['ziemniaki', 'ziemniaki', 'ziemniaki'],
        // another word that only begins the same way
        ['cebulaki białe', 'cebula', 'cebulaki białe'],
        ['Tagliatelle', '', 'Tagliatelle'],
    ])('%s under %s', (name, root, out) => expect(shortName(name, root)).toBe(out));
});

it('inside a sentence a full name starts small, a variety keeps its capital', () => {
    expect(inlineName('Szalotka', 'Cebula')).toBe('szalotka');
    expect(inlineName('Ziemniaki Bryza', 'Ziemniaki')).toBe('Bryza');
    expect(inlineName('Ziemniaki mączyste (typ C)', 'Ziemniaki')).toBe('mączyste (typ C)');
});

it('kinds go A, AB, B, BC, C, names without a type A–Z', () => {
    const names = ['z (typ C)', 'z (typ BC)', 'z (typ A)', 'z (typ B)', 'z (typ AB)'];
    expect(sortKinds(names.map((name) => ({ name }))).map((n) => n.name)).toEqual([
        'z (typ A)',
        'z (typ AB)',
        'z (typ B)',
        'z (typ BC)',
        'z (typ C)',
    ]);
    expect(sortKinds([{ name: 'żółta' }, { name: 'biała' }]).map((n) => n.name)).toEqual([
        'biała',
        'żółta',
    ]);
});

it('variety names stop at the limit', () => {
    const l = ['z Bryza', 'z Gracja', 'z Irga'].map((n, i) => node(i, n));
    expect(varietyNames(l, 'z', 6)).toBe('Bryza, Gracja, Irga');
    expect(varietyNames(l, 'z', 2)).toBe('Bryza, Gracja i inne');
});

it('compares facts that at least two kinds have, at most three', () => {
    const kinds = [
        node(1, 'a', { facts: facts('kolor', 'do czego', 'skórka') }),
        node(2, 'b', { facts: facts('do czego', 'skórka', 'miąższ', 'kolor') }),
        node(3, 'c', { facts: facts('miąższ', 'smak') }),
    ];
    expect(comparedFacts(kinds)).toEqual(['kolor', 'do czego', 'skórka']);
    expect(comparedFacts(kinds.slice(0, 1))).toEqual([]);
});

it('finds an ingredient in a branch', () => {
    const kind = node(1, 'k', { children: [node(2, 'v')] });
    expect([holds(kind, 1), holds(kind, 2), holds(kind, 3), holds(kind, null)]).toEqual([
        true,
        true,
        false,
        false,
    ]);
});

describe('a card opened from a recipe', () => {
    const sub = (
        ingredientId: number,
        name: string,
        rating: IKnowledgeFrom['substitutes'][number]['rating'],
        mix = false
    ) => ({ ingredientId, name, rating, mix });
    const from = (...substitutes: IKnowledgeFrom['substitutes']): IKnowledgeFrom => ({
        recipe: { id: 1, name: 'Purée' },
        ingredientId: 9,
        name: 'ziemniaki mączyste (typ C)',
        substitutes,
    });
    const line = (f: IKnowledgeFrom) =>
        substituteGroups(f, 'ziemniaki')
            .map((g) => `${g.title}: ${g.names}.`)
            .join(' ');

    it('lists substitutes by rating, unrated last', () => {
        expect(
            line(
                from(
                    sub(1, 'Bataty', null),
                    sub(2, 'ziemniaki sałatkowe (typ A)', 'fallback'),
                    sub(3, 'ziemniaki lekko mączyste (typ BC)', 'good'),
                    sub(4, 'Topinambur', 'good', true),
                    sub(5, 'ziemniaki ogólnoużytkowe (typ B)', 'medium')
                )
            )
        ).toBe(
            'Dobry zamiennik: lekko mączyste (typ BC), pół na pół z: topinambur. ' +
                'Średni: ogólnoużytkowe (typ B). Awaryjny: sałatkowe (typ A). ' +
                'Zamiennik bez oceny: bataty.'
        );
    });

    it('drops empty groups', () => {
        expect(line(from())).toBe('');
        expect(line(from(sub(1, 'Bataty', 'fallback')))).toBe('Awaryjny zamiennik: bataty.');
        expect(line(from(sub(1, 'Bataty', null)))).toBe('Zamiennik bez oceny: bataty.');
    });

    it('labels a kind by the full swap when there are both', () => {
        const f = from(sub(1, 'x', 'good', true), sub(1, 'x', 'medium'), sub(2, 'y', null, true));
        expect(recipeSays(f, true, 9)).toEqual({ rank: 0, words: 'do tego przepisu' });
        expect(recipeSays(f, false, 1)).toEqual({ rank: 2, words: 'średni zamiennik' });
        expect(recipeSays(f, false, 2)).toEqual({ rank: 4, words: 'zamiennik pół na pół' });
        expect(recipeSays(f, false, 3).words).toBeNull();
        expect(recipeSays(null, false, 1).words).toBeNull();
    });
});

describe('findVarieties', () => {
    const v = (name: string, parent: string, root: string, kind = false): IKnowledgeVariety => ({
        id: 1,
        name,
        parent,
        root,
        kind,
        about: null,
        card: { slug: 's', name: 'S' },
    });
    const all = [
        v('Ziemniaki Bryza', 'Ziemniaki mączyste (typ C)', 'Ziemniaki'),
        v('Cebula żółta', 'Cebula', 'Cebula'),
        v('Szalotka', 'Cebula', 'Cebula'),
    ];
    const names = (q: string) => findVarieties(all, q).map((x) => x.name);

    it('ignores case and Polish characters', () => {
        expect(names('BRYZA')).toEqual(['Ziemniaki Bryza']);
        expect(names('zolta')).toEqual(['Cebula żółta']);
    });
    it('the shared beginning finds no varieties, neither does an empty search', () => {
        expect(names('ziemn')).toEqual([]);
        expect(names('cebula')).toEqual([]);
        expect(names(' ')).toEqual([]);
    });
    it('says where a variety belongs', () => {
        expect(varietyPlace(all[0]!)).toBe('odmiana, mączyste (typ C)');
        expect(varietyPlace(all[2]!)).toBe('odmiana, cebula');
        expect(varietyPlace(v('a b', 'a', 'a', true))).toBe('rodzaj, a');
    });
});
