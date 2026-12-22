import { describe, expect, it } from 'vitest';

import { knowledgeSections, levenshtein, matchCard, nearestCard, slugify } from '../knowledge';

import type { IKnowledgeListItem } from '@/data/dtos/knowledge/KnowledgeDto';

const pasta = { id: 1, name: 'Makarony', slug: 'makarony', sort: 1 };
const tech = { id: 2, name: 'Techniki', slug: 'techniki', sort: 2 };
const long = { id: 10, name: 'długie', sort: 1 };
const ribbons = { id: 11, name: 'wstążki', sort: 2 };

let id = 0;
const card = (name: string, x: Partial<IKnowledgeListItem> = {}): IKnowledgeListItem => ({
    id: ++id,
    slug: slugify(name),
    name,
    aliases: [],
    topic: pasta,
    group: null,
    summary: 's',
    image: null,
    status: 'published',
    ...x,
});

const cards = [
    card('Tagliatelle', { group: ribbons, aliases: ['wstążki', 'taśmy'] }),
    card('Spaghetti', { group: long }),
    card('Deglasowanie', { topic: tech }),
    card('Fettuccine', { group: ribbons }),
    card('Łazanki'),
];

describe('matchCard', () => {
    it('finds by name without highlighting an alias', () => {
        expect(matchCard(cards[0]!, 'TAGLIA')).toEqual({ alias: null });
        expect(matchCard(cards[0]!, '  ')).toEqual({ alias: null });
    });
    it('finds by another name and says which one', () => {
        expect(matchCard(cards[0]!, 'wstąż')).toEqual({ alias: 'wstążki' });
        expect(matchCard(cards[0]!, 'tasm')).toEqual({ alias: 'taśmy' });
    });
    it('ignores Polish characters on both sides', () => {
        expect(matchCard(cards[4]!, 'lazan')).toEqual({ alias: null });
        expect(matchCard(cards[4]!, 'ŁAZAN')).toEqual({ alias: null });
        expect(matchCard(cards[1]!, 'gnocchi')).toBeNull();
    });
});

describe('knowledgeSections', () => {
    it('keeps the topic and group order, cards A–Z, cards outside groups last', () => {
        const s = knowledgeSections(cards, '');
        expect(s.map((t) => [t.topic.name, t.count])).toEqual([
            ['Makarony', 4],
            ['Techniki', 1],
        ]);
        expect(s[0]!.groups.map((g) => [g.id, g.cards.map((c) => c.card.name)])).toEqual([
            ['g-10', ['Spaghetti']],
            ['g-11', ['Fettuccine', 'Tagliatelle']],
            ['t-1-inne', ['Łazanki']],
        ]);
    });
    it('drops topics and groups without a match', () => {
        const s = knowledgeSections(cards, 'wstaz');
        expect(s).toHaveLength(1);
        expect(s[0]!.groups.map((g) => g.id)).toEqual(['g-11']);
        expect(s[0]!.groups[0]!.cards).toEqual([{ card: cards[0], alias: 'wstążki' }]);
        expect(knowledgeSections(cards, 'gnocchi')).toEqual([]);
    });
});

it('slugify matches the API', () => {
    expect(slugify('Mąka pszenna typ 00')).toBe('maka-pszenna-typ-00');
    expect(slugify('  Płaty do lasagne!  ')).toBe('platy-do-lasagne');
    expect(slugify('Crème brûlée')).toBe('creme-brulee');
    expect(slugify('???')).toBe('');
});

describe('nearestCard', () => {
    it('counts typos', () => {
        expect(levenshtein('tagliatele', 'tagliatelle')).toBe(1);
        expect(levenshtein('', 'abc')).toBe(3);
        expect(levenshtein('abc', 'abc')).toBe(0);
    });
    it('suggests a card at most two typos away', () => {
        expect(nearestCard(cards, 'tagliatele')?.name).toBe('Tagliatelle');
        expect(nearestCard(cards, 'fetuccinne')?.name).toBe('Fettuccine');
        expect(nearestCard(cards, 'lazanki')?.name).toBe('Łazanki');
        expect(nearestCard(cards, 'wstazka')?.name).toBe('Tagliatelle');
    });
    it('suggests nothing for an unrelated or very short address', () => {
        expect(nearestCard(cards, 'ravioli')).toBeNull();
        expect(nearestCard([card('Pici')], 'ab')).toBeNull();
    });
});
