import { describe, expect, it } from 'vitest';

import {
    cookScreens,
    type IMiseItem,
    type IMiseStep,
    miseContext,
    miseLeft,
    miseRecipe,
    resumeScreen,
} from '../mise';
import { plan } from '../misePlan';
import { type IRefContext, viewSegments } from '../stepRefs';

import { RecipeIngredientDto } from '@/data/dtos/recipe/RecipeIngredientDto';

const item = (text: string, o: Partial<IMiseItem> = {}): IMiseItem => ({
    key: 'k',
    text,
    how: null,
    beforeStep: null,
    when: null,
    ...o,
});
const step = (stepNo: number, o: Partial<IMiseStep> = {}): IMiseStep => ({
    stepNo,
    optional: false,
    prep: false,
    prepLead: null,
    timeMin: null,
    timeMax: null,
    ...o,
});
const units = [
    { id: 1, name: 'g', noQty: false },
    { id: 2, name: 'do smaku', noQty: true },
    {
        id: 3,
        name: 'łyżka',
        noQty: false,
        forms: ['łyżka', 'łyżki', 'łyżek'] as [string, string, string],
    },
];
const ing = (
    key: string,
    ingredientName: string,
    quantity: string | null,
    unitId: number,
    id = 1
) =>
    new RecipeIngredientDto({
        key,
        ingredientName,
        quantity,
        unitId,
        sortOrder: id,
        ingredientId: id,
        unit: units.find((u) => u.id === unitId)!.name,
    });
const boczek = ing('boczek', 'Boczek wędzony', '150', 1, 5);
boczek.substitutes = [
    { ingredientId: 9, name: 'Pancetta', mix: false, quantity: null, unitId: null },
    { ingredientId: 9, name: 'Pancetta', mix: true, quantity: null, unitId: null },
] as unknown as RecipeIngredientDto['substitutes'];
const ctx = (o: Partial<IRefContext> = {}): IRefContext => ({
    ingredients: [
        ing('papryka', 'Papryka', '900', 1, 1),
        ing('sojowy', 'Sos sojowy', '6', 3, 2),
        ing('ocet', 'Ocet ryżowy', '3', 3, 3),
        ing('parmezan', 'Parmezan', null, 2, 4),
        boczek,
    ],
    steps: [],
    units,
    ratio: 1,
    subs: {},
    ...o,
});
const tileOf = (m: IMiseItem, c = ctx()) => miseRecipe([step(1), step(2)], [m], c).items[0]!;

describe('a tile', () => {
    it('ingredient, quantity and how', () => {
        expect(tileOf(item('{{ing:papryka}}', { how: 'w paski', beforeStep: 2 }))).toEqual({
            key: 'k',
            before: 2,
            when: null,
            name: 'papryka',
            parts: [{ qty: '900 g', name: 'papryka' }],
            wide: false,
            how: 'w paski',
            optional: false,
            swap: null,
        });
        expect(tileOf(item('{{ing:papryka}}')).parts).toHaveLength(1);
        expect(tileOf(item('{{ing:parmezan}}', { how: 'starty' })).parts[0]!.qty).toBe('do smaku');
    });
    it('servings change the quantity', () => {
        expect(tileOf(item('{{ing:papryka}}'), ctx({ ratio: 3 })).parts[0]!.qty).toBe('2700 g');
    });
    it("the author's own name", () => {
        expect(tileOf(item('papryki {{ing:papryka}}', { how: 'w paski' })).name).toBe('papryki');
        expect(tileOf(item('makaron', { how: 'ugotowany' }))).toMatchObject({
            name: 'makaron',
            parts: [],
        });
    });
    it('several ingredients: one wide tile', () => {
        expect(
            tileOf(item('sos {{ing:sojowy}}, {{ing:ocet}}', { how: 'wymieszany w misce' }))
        ).toMatchObject({
            name: 'sos',
            wide: true,
            parts: [
                { qty: '6 łyżek', name: 'sos sojowy' },
                { qty: '3 łyżki', name: 'ocet ryżowy' },
            ],
        });
        expect(tileOf(item('{{ing:sojowy}} {{ing:ocet}}')).name).toBe('');
    });
    it('a sentence without "how" stays whole, without quantities', () => {
        expect(tileOf(item('Pokrój paprykę {{ing:papryka}} w paski.'))).toMatchObject({
            name: 'Pokrój paprykę w paski.',
            parts: [],
            wide: false,
        });
        expect(tileOf(item('Zmieszaj sos {{ing:sojowy}} i ocet {{ing:ocet}}.'))).toMatchObject({
            name: 'Zmieszaj sos i ocet.',
            parts: [],
            wide: true,
        });
    });
    it('commas between dropped refs go with them', () => {
        expect(tileOf(item('sos {{ing:sojowy}}, {{ing:ocet}}, {{ing:papryka}}')).name).toBe('sos');
        expect(tileOf(item('Umyj {{ing:sojowy}}, {{ing:ocet}} i osusz.')).name).toBe(
            'Umyj i osusz.'
        );
    });
    it('a long sentence takes the whole row, a short one an ordinary tile', () => {
        const wide = (text: string) => miseRecipe([step(1)], [item(text)], ctx()).items[0]!.wide;
        expect(
            wide(
                'Pokrój paprykę {{ing:papryka}} w paski szerokości ok. 1 cm, a potem każdy na pół.'
            )
        ).toBe(true);
        expect(wide('Pokrój paprykę {{ing:papryka}} w grubą kostkę.')).toBe(false);
    });

    it('a sentence with "how" added becomes the ingredient', () => {
        expect(
            tileOf(item('Pokrój paprykę {{ing:papryka}} w paski.', { how: 'w paski' }))
        ).toMatchObject({ name: 'papryka', parts: [{ qty: '900 g', name: 'papryka' }] });
    });
    it('a substitute changes the name and says what it replaces', () => {
        const swapped = ctx({ subs: { 5: { ingredientId: 9, mix: false } } });
        expect(tileOf(item('boczek {{ing:boczek}}', { how: 'w kostkę' }), swapped)).toMatchObject({
            name: 'pancetta',
            swap: 'zamiast: boczek wędzony',
        });
        expect(tileOf(item('Pokrój boczek {{ing:boczek}}.'), swapped)).toMatchObject({
            name: 'Pokrój boczek.',
            swap: 'pancetta zamiast: boczek wędzony',
        });
        const half = ctx({ subs: { 5: { ingredientId: 9, mix: true } } });
        expect(tileOf(item('{{ing:boczek}}', { how: 'w kostkę' }), half)).toMatchObject({
            name: 'boczek wędzony + pancetta',
            swap: null,
        });
    });
    it('optional with its step', () => {
        const r = miseRecipe([step(1, { optional: true })], [item('x', { how: 'y' })], ctx());
        expect(r.items[0]!.optional).toBe(true);
    });
});

describe('miseRecipe', () => {
    it('no time, a moment, a number and a range are different', () => {
        const steps = [
            step(1),
            step(2, { timeMin: 0 }),
            step(3, { timeMin: 5 }),
            step(4, { timeMin: 20, timeMax: 25 }),
        ];
        expect(miseRecipe(steps, [], ctx()).time).toEqual([null, [0, 0], [5, 5], [20, 25]]);
    });
    it('steps done ahead with their label', () => {
        const steps = [
            step(1, { prep: true, prepLead: 'dzień wcześniej' }),
            step(2, { prep: true, prepLead: '12 h' }),
            step(3, { prep: true }),
        ];
        expect(miseRecipe(steps, [], ctx()).prep).toEqual({
            1: 'Dzień wcześniej',
            2: '12 h wcześniej',
            3: 'Przygotuj wcześniej',
        });
    });
    it('"at the start" is step 1; a removed step is left out', () => {
        const items = [item('a'), item('b', { beforeStep: 0 }), item('c', { beforeStep: 3 })];
        expect(miseRecipe([step(1), step(2)], items, ctx()).items.map((m) => m.name)).toEqual([
            'a',
        ]);
    });
    it("today's leczo, sentences and no times: everything before the start", () => {
        const items = [
            item('Pokrój paprykę {{ing:papryka}} w paski.', { key: 'a', beforeStep: 2 }),
            item('Zmieszaj {{ing:sojowy}} i {{ing:ocet}}.', { key: 'b' }),
        ];
        const p = plan(miseRecipe([step(1), step(2)], items, ctx()));
        expect(p.start.map((m) => m.key)).toEqual(['b', 'a']);
        expect(p.windows).toEqual([]);
    });
});

describe('cooking mode screens', () => {
    const steps = [1, 2, 3].map((n) => step(n, { timeMin: 10 }));
    const r = miseRecipe(
        steps,
        [
            item('cebula', { key: 'a' }),
            item('papryka', { key: 'b', beforeStep: 3 }),
            item('oregano', { key: 'c', beforeStep: 3 }),
        ],
        ctx()
    );
    const show = { before: true, plan: true };

    it('without preparations: as before the feature', () => {
        expect(cookScreens(steps, [], { before: false, plan: false })).toEqual([
            'step-1',
            'step-2',
            'step-3',
        ]);
    });
    it('the plan first; "Przed krokiem N" only for what could wait', () => {
        expect(cookScreens(steps, miseLeft(r, []), show)).toEqual([
            'before',
            'plan',
            'step-1',
            'step-2',
            'mise-3',
            'step-3',
        ]);
    });
    it('the screen goes away once everything is ticked, but not from under the reader', () => {
        const left = miseLeft(r, ['b', 'c']);
        expect(cookScreens(steps, left, show)).not.toContain('mise-3');
        expect(cookScreens(steps, left, show, 'mise-3')).toContain('mise-3');
    });
    it('resuming opens the next step, or what is left before it', () => {
        const at = (done: number[], ticked: string[] = []) =>
            resumeScreen(cookScreens(steps, miseLeft(r, ticked), show), steps, done);
        expect(at([])).toBe('before');
        expect(at([1])).toBe('step-2');
        expect(at([1, 2], ['b'])).toBe('mise-3');
        expect(at([1, 2], ['b', 'c'])).toBe('step-3');
    });
});

it('fractions and "reszta" in preparations ignore those in the steps', () => {
    const c = {
        ingredients: [
            new RecipeIngredientDto({ key: 'cebula', ingredientName: 'cebula', quantity: '4' }),
        ],
        steps: ['Dodaj {{ing:cebula|3/4}}'],
        units: [],
        ratio: 1,
        subs: {},
    };
    const texts = [{ text: 'Posiekaj {{ing:cebula|1/2}}' }, { text: 'Pokrój {{ing:cebula|rest}}' }];
    const own = miseContext(c, texts);
    expect(viewSegments(texts[1]!.text, own)[1]).toMatchObject({ qty: '2' });
    expect(viewSegments(texts[1]!.text, c)[1]).toMatchObject({ qty: '1' });
});
