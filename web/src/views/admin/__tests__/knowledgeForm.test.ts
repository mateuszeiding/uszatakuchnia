import { describe, expect, it } from 'vitest';

import {
    blankFact,
    copyForm,
    deleteEffects,
    formFromCard,
    mapServerErrors,
    mergeSaved,
    snapshot,
    toPayload,
    validateForm,
} from '../knowledgeForm';

import type { IKnowledgeCard } from '@/data/dtos/knowledge/KnowledgeDto';
import { fitWithin } from '@/shared/utils/image';

const card: IKnowledgeCard = {
    id: 3,
    slug: 'tagliatelle',
    name: 'Tagliatelle',
    aliases: ['wstążki'],
    topic: { id: 1, name: 'Makarony', slug: 'makarony', sort: 1 },
    group: { id: 2, name: 'wstążki', sort: 2 },
    summary: 'Płaskie wstążki.',
    image: { url: '/api/photos/4', alt: 'Wstążki' },
    status: 'published',
    body: 'Raz.\n\nDwa.',
    facts: [{ name: 'szerokość', value: 'ok. 6 mm', note: null }],
    similar: [],
    recipes: [],
    links: {
        ingredient: { id: 7, name: 'makaron tagliatelle', usedIn: 2 },
        terms: [{ id: 9, name: 'tagliatelle' }],
        updatedAt: '2026-12-22T10:00:00Z',
    },
};

describe('knowledge form', () => {
    it('survives a round trip', () => {
        expect(toPayload(formFromCard(card))).toEqual({
            name: 'Tagliatelle',
            slug: 'tagliatelle',
            aliases: ['wstążki'],
            topicId: 1,
            groupId: 2,
            summary: 'Płaskie wstążki.',
            body: 'Raz.\n\nDwa.',
            image: { url: '/api/photos/4', alt: 'Wstążki' },
            facts: [{ name: 'szerokość', value: 'ok. 6 mm', note: null }],
            ingredientId: 7,
            termIds: [9],
            status: 'published',
        });
    });
    it('starts a new card as a draft and clears what is empty', () => {
        const f = formFromCard(undefined, 1);
        f.facts.push(blankFact());
        f.alt = 'opis bez zdjęcia';
        expect(toPayload(f)).toMatchObject({
            topicId: 1,
            body: null,
            image: null,
            facts: [],
            status: 'draft',
        });
    });
    it('does not count an empty fact row as a change', () => {
        const f = formFromCard(card);
        const before = snapshot(f);
        f.facts.push(blankFact());
        expect(snapshot(f)).toBe(before);
        f.facts[1]!.name = 'ciasto';
        expect(snapshot(f)).not.toBe(before);
    });
    it('asks for the required fields', () => {
        expect(Object.keys(validateForm(formFromCard())).sort()).toEqual([
            'name',
            'summary',
            'topicId',
        ]);
        expect(validateForm(formFromCard(card))).toEqual({});
    });
    it('checks the address, the alt text, the length and half-filled facts', () => {
        const f = formFromCard(card);
        f.slug = 'Zły adres';
        f.alt = ' ';
        f.summary = 'ż'.repeat(161);
        f.facts[0]!.value = '';
        const e = validateForm(f);
        expect(Object.keys(e).sort()).toEqual(['alt', `fact-${f.facts[0]!.id}`, 'slug', 'summary']);
        f.summary = 'ż'.repeat(160);
        expect(validateForm(f).summary).toBeUndefined();
    });
    it('puts API errors next to the right fields', () => {
        const f = formFromCard(card);
        f.facts.unshift(blankFact());
        expect(
            mapServerErrors(
                [
                    { field: 'facts[0].value', message: 'a' },
                    { field: 'aliases[1]', message: 'b' },
                    { field: 'image.alt', message: 'c' },
                    { field: 'slug', message: 'd' },
                ],
                f
            )
        ).toEqual({ [`fact-${f.facts[1]!.id}`]: 'a', aliases: 'b', alt: 'c', slug: 'd' });
    });
});

describe('mergeSaved', () => {
    it('takes the server values when nothing changed since sending', () => {
        const f = formFromCard(card);
        f.slug = '';
        f.name = ' Tagliatelle ';
        const server = formFromCard(card);
        const merged = mergeSaved(copyForm(f), f, server);
        expect(merged).toMatchObject({ slug: 'tagliatelle', name: 'Tagliatelle' });
        expect(snapshot(merged)).toBe(snapshot(server));
    });
    it('keeps what was edited during the save, as an unsaved change', () => {
        const f = formFromCard(card);
        f.slug = '';
        const sent = copyForm(f);
        f.summary = 'Nowszy opis.';
        f.aliases = [...f.aliases, 'taśmy'];
        f.groupId = null;
        f.facts[0]!.value = 'ok. 7 mm';
        const server = formFromCard(card);
        const merged = mergeSaved(sent, f, server);
        expect(merged).toMatchObject({
            slug: 'tagliatelle',
            summary: 'Nowszy opis.',
            aliases: ['wstążki', 'taśmy'],
            groupId: null,
        });
        expect(merged.facts).toEqual(f.facts);
        expect(snapshot(merged)).not.toBe(snapshot(server));
    });
    it('keeps an address typed during the save', () => {
        const f = formFromCard(card);
        f.slug = '';
        const sent = copyForm(f);
        f.slug = 'moj-adres';
        expect(mergeSaved(sent, f, formFromCard(card)).slug).toBe('moj-adres');
    });
});

it('deleteEffects lists terms and the ingredient', () => {
    expect(deleteEffects(card.links).map((x) => `${x.kind} ${x.name} ${x.effect}`)).toEqual([
        'pojęcie słowniczka tagliatelle — wyjaśnienie zostanie, zniknie link „Więcej”',
        'składnik makaron tagliatelle (2 przepisy) — nazwa przestanie być podkreślona',
    ]);
    expect(deleteEffects(undefined)).toEqual([]);
});

it('fitWithin only scales down and keeps the proportions', () => {
    expect(fitWithin(4000, 2000, 1600)).toEqual({ w: 1600, h: 800 });
    expect(fitWithin(1000, 3200, 1600)).toEqual({ w: 500, h: 1600 });
    expect(fitWithin(300, 200, 1600)).toEqual({ w: 300, h: 200 });
});
