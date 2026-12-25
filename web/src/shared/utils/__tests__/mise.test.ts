import { describe, expect, it } from 'vitest';

import {
    cookScreens,
    type IMiseItem,
    miseBefore,
    miseContext,
    miseGroups,
    resumeScreen,
    thingsLeft,
} from '../mise';
import { viewSegments } from '../stepRefs';

import { RecipeIngredientDto } from '@/data/dtos/recipe/RecipeIngredientDto';

const item = (key: string, beforeStep: number | null): IMiseItem => ({
    key,
    text: key,
    beforeStep,
});
const step = (stepNo: number, optional = false) => ({ stepNo, optional });
const steps = [1, 2, 3, 4, 5].map((n) => step(n));
const items = [item('jajka', 5), item('cebula', null), item('cukinia', 4), item('natka', 5)];

describe('miseGroups', () => {
    it('"Na start" first, then steps ascending; author order inside a group', () => {
        expect(miseGroups(items, steps).map((g) => [g.label, g.items.map((i) => i.key)])).toEqual([
            ['Na start', ['cebula']],
            ['Przed krokiem 4', ['cukinia']],
            ['Przed krokiem 5', ['jajka', 'natka']],
        ]);
    });
    it('a draft may point at a removed step: such an item is not shown', () => {
        expect(miseGroups([item('a', 0), item('b', 6)], steps)).toEqual([]);
    });
    it('items before one step', () => {
        expect(miseBefore(items, 5).map((i) => i.key)).toEqual(['jajka', 'natka']);
        expect(miseBefore(items, 3)).toEqual([]);
    });
});

const names = (s: ReturnType<typeof cookScreens>) =>
    s.map((x) =>
        x.kind === 'step'
            ? `krok ${x.index + 1}`
            : x.kind === 'mise'
              ? `mise ${x.before ?? 'start'}`
              : 'uwagi'
    );

describe('cookScreens', () => {
    it('without preparations: as before the feature', () => {
        expect(names(cookScreens(steps.slice(0, 2), [], true))).toEqual([
            'uwagi',
            'krok 1',
            'krok 2',
        ]);
        expect(names(cookScreens(steps.slice(0, 2), [], false))).toEqual(['krok 1', 'krok 2']);
    });
    it('preparations get their own screens and keep step numbers', () => {
        expect(names(cookScreens(steps, items, true))).toEqual([
            'uwagi',
            'mise start',
            'krok 1',
            'krok 2',
            'krok 3',
            'mise 4',
            'krok 4',
            'mise 5',
            'krok 5',
        ]);
    });
    it('both "at the start" and "before step 1"', () => {
        expect(
            names(cookScreens(steps.slice(0, 1), [item('b', 1), item('a', null)], false))
        ).toEqual(['mise start', 'mise 1', 'krok 1']);
    });
});

describe('resumeScreen', () => {
    const screens = cookScreens(steps, items, true);
    const at = (done: number[], ticked: string[] = []) =>
        names([screens[resumeScreen(screens, steps, done, ticked)]!])[0];

    it('nothing checked: from the first screen, also with preparations ticked', () => {
        expect(at([])).toBe('uwagi');
        expect(at([], ['cebula'])).toBe('uwagi');
    });
    it('opens the preparations of the next step while some are left', () => {
        expect(at([1, 2, 3])).toBe('mise 4');
        expect(at([1, 2, 3, 4], ['jajka'])).toBe('mise 5');
    });
    it('opens the step itself when they are done or there are none', () => {
        expect(at([1, 2, 3], ['cukinia'])).toBe('krok 4');
        expect(at([1])).toBe('krok 2');
    });
});

it('thingsLeft — odmiana', () => {
    expect([1, 2, 5, 22].map(thingsLeft)).toEqual(['1 rzecz', '2 rzeczy', '5 rzeczy', '22 rzeczy']);
});

it('fractions and "reszta" in preparations ignore those in the steps', () => {
    const ctx = {
        ingredients: [
            new RecipeIngredientDto({ key: 'cebula', ingredientName: 'cebula', quantity: '4' }),
        ],
        steps: ['Dodaj {{ing:cebula|3/4}}'],
        units: [],
        ratio: 1,
        subs: {},
    };
    const texts = [{ text: 'Posiekaj {{ing:cebula|1/2}}' }, { text: 'Pokrój {{ing:cebula|rest}}' }];
    const own = miseContext(ctx, texts);
    expect(viewSegments(texts[1]!.text, own)[1]).toMatchObject({ qty: '2' });
    expect(viewSegments(texts[1]!.text, ctx)[1]).toMatchObject({ qty: '1' });
});
