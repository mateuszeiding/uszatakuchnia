import { describe, expect, it, vi } from 'vitest';

// RecipeDto imports the API client, and createAuth builds the Auth0 client at import
// time, which needs a browser (window.location).
vi.mock('@/auth/createAuth', () => ({
    auth0: {},
    isOwner: { value: false },
    accessToken: () => Promise.resolve(null),
}));

import {
    blankEquip,
    blankStep,
    fromRecipe,
    moveTipToStep,
    newForm,
    subAmountError,
    toRequest,
    validate,
} from '../recipeForm';

import { RecipeDto } from '@/data/dtos/recipe/RecipeDto';

describe('wskazówki w formularzu', () => {
    it('fromRecipe maps hints', () => {
        const r = new RecipeDto({
            name: 'x',
            steps: [
                { stepNo: 1, section: null, text: 'a', prep: false, prepLead: null, hints: ['h'] },
            ],
        } as unknown as Partial<RecipeDto>);
        expect(fromRecipe(r).stepGroups[0]!.items[0]!.hints).toEqual(['h']);
    });

    it('toRequest drops blank hints', () => {
        const f = newForm();
        f.stepGroups[0]!.items[0] = { ...blankStep(), text: 'krok', hints: [' a ', '', '  '] };
        expect(toRequest(f, 'draft').steps[0]!.hints).toEqual(['a']);
    });

    it('moveTipToStep appends and clears tip', () => {
        const f = newForm();
        const s = { ...blankStep(), text: 'krok', hints: ['x'] };
        f.stepGroups[0]!.items[0] = s;
        f.tip = ' rada ';
        moveTipToStep(f, s.id);
        expect(f.stepGroups[0]!.items[0]!.hints).toEqual(['x', 'rada']);
        expect(f.tip).toBe('');
    });

    it('moveTipToStep splits a tip over 300 chars on sentence boundaries', () => {
        const f = newForm();
        const s = { ...blankStep(), text: 'krok' };
        f.stepGroups[0]!.items[0] = s;
        const a = `${'a'.repeat(199)}.`;
        const b = `${'b'.repeat(149)}!`;
        const c = `${'c'.repeat(49)}?`;
        f.tip = `${a} ${b} ${c}`;
        moveTipToStep(f, s.id);
        expect(s.hints).toEqual([a, `${b} ${c}`]);
        expect(f.tip).toBe('');
        expect(validate(f, undefined).errors.steps).toBeUndefined();
    });

    it('validate flags hint over 300 chars', () => {
        const f = newForm();
        f.stepGroups[0]!.items[0] = { ...blankStep(), text: 'a' };
        f.stepGroups[0]!.items.push({ ...blankStep(), text: 'b', hints: ['ż'.repeat(301)] });
        expect(validate(f, undefined).errors.steps).toBe(
            'Krok 2: wskazówka może mieć najwyżej 300 znaków.'
        );
        f.stepGroups[0]!.items[1]!.hints = ['ż'.repeat(300)];
        expect(validate(f, undefined).errors.steps).toBeUndefined();
    });
});

describe('sprzęt w formularzu', () => {
    it('fromRecipe → toRequest zachowuje kolejność, doprecyzowanie i opcjonalny', () => {
        const r = new RecipeDto({
            name: 'x',
            equipment: [
                { equipmentId: 3, name: 'garnek', spec: '3–4 l', optional: false, capacityL: 4 },
                { equipmentId: 1, name: 'robot', spec: null, optional: true },
            ],
        } as unknown as Partial<RecipeDto>);
        const f = fromRecipe(r);
        expect(f.equipment.map((e) => [e.name, e.capacity])).toEqual([
            ['garnek', '4'],
            ['robot', ''],
        ]);
        f.equipment[1]!.capacity = '1,5';
        expect(toRequest(f, 'draft').equipment).toEqual([
            { equipmentId: 3, spec: '3–4 l', optional: false, capacityL: 4 },
            { equipmentId: 1, spec: null, optional: true, capacityL: 1.5 },
        ]);
    });

    it('pojemność: przecinek albo kropka; literówka = błąd wiersza', () => {
        const f = newForm();
        const pot = { ...blankEquip(), equipmentId: 3, name: 'garnek', capacity: '0.75' };
        f.equipment = [pot];
        expect(toRequest(f, 'draft').equipment[0]!.capacityL).toBe(0.75);
        expect(validate(f, undefined).rows[pot.id]).toBeUndefined();
        pot.capacity = '4 l';
        expect(validate(f, undefined).rows[pot.id]).toContain('Pojemność');
        expect(toRequest(f, 'draft').equipment[0]!.capacityL).toBeNull();
    });

    it('pusty wiersz pomijany, wpisany bez wyboru = błąd wiersza', () => {
        const f = newForm();
        const empty = blankEquip();
        const typed = { ...blankEquip(), name: 'termometr' };
        f.equipment = [empty, typed];
        expect(toRequest(f, 'draft').equipment).toEqual([]);
        const v = validate(f, undefined);
        expect(v.rows[typed.id]).toBeTruthy();
        expect(v.rows[empty.id]).toBeUndefined();
        expect(v.errors.equipment).toBe('Popraw sprzęt (1).');
    });
});

describe('zamienniki w formularzu', () => {
    it('fromRecipe → toRequest: zamiennik i pół na pół, bez zamiennika równego głównemu', () => {
        const r = new RecipeDto({
            name: 'x',
            ingredients: [
                {
                    sortOrder: 1,
                    section: null,
                    ingredientId: 10,
                    ingredientName: 'Wołowina',
                    quantity: '500',
                    unitId: 1,
                    optional: false,
                    substitutes: [
                        { ingredientId: 11, name: 'Wieprzowina', mix: false, rating: 'fallback' },
                        { ingredientId: 11, name: 'Wieprzowina', mix: true },
                    ],
                },
            ],
        } as unknown as Partial<RecipeDto>);
        const f = fromRecipe(r);
        const it = f.ingGroups[0]!.items[0]!;
        expect(it.substitutes).toEqual([
            {
                ingredientId: 11,
                name: 'Wieprzowina',
                mix: false,
                qty: '',
                unitId: null,
                rating: 'fallback',
            },
            {
                ingredientId: 11,
                name: 'Wieprzowina',
                mix: true,
                qty: '',
                unitId: null,
                rating: null,
            },
        ]);
        it.substitutes.push({
            ingredientId: 10,
            name: 'Wołowina',
            mix: false,
            qty: '',
            unitId: null,
            rating: null,
        });
        expect(toRequest(f, 'draft').ingredients[0]!.substitutes).toEqual([
            { ingredientId: 11, mix: false, quantity: null, unitId: null, rating: 'fallback' },
            { ingredientId: 11, mix: true, quantity: null, unitId: null, rating: null },
        ]);
    });

    it('własna ilość zamiennika: zawsze ilość i jednostka razem', () => {
        const r = new RecipeDto({
            name: 'x',
            ingredients: [
                {
                    sortOrder: 1,
                    section: null,
                    ingredientId: 10,
                    ingredientName: 'Kości',
                    quantity: '165',
                    unitId: 1,
                    optional: false,
                    substitutes: [
                        {
                            ingredientId: 11,
                            name: 'Golonka',
                            mix: true,
                            quantity: '0,5',
                            unitId: 2,
                            unit: 'sztuka',
                        },
                    ],
                },
            ],
        } as unknown as Partial<RecipeDto>);
        const f = fromRecipe(r);
        const s = f.ingGroups[0]!.items[0]!.substitutes[0]!;
        expect(s).toMatchObject({ qty: '0,5', unitId: 2 });
        expect(toRequest(f, 'draft').ingredients[0]!.substitutes).toEqual([
            { ingredientId: 11, mix: true, quantity: '0,5', unitId: 2, rating: null },
        ]);
        const units = [
            { id: 1, name: 'g', noQty: false },
            { id: 2, name: 'sztuka', noQty: false },
            { id: 9, name: 'do smaku', noQty: true },
        ];
        expect(subAmountError('', null, units)).toBeNull();
        expect(subAmountError('0,5', 2, units)).toBeNull();
        expect(subAmountError('0,5', null, units)).toBe(
            'Podaj ilość i jednostkę albo wybierz „Jak oryginał”.'
        );
        expect(subAmountError('', 2, units)).toBe(
            'Podaj ilość i jednostkę albo wybierz „Jak oryginał”.'
        );
        expect(subAmountError('pół', 2, units)).toContain('Nieznany format');
        expect(subAmountError('1', 9, units)).toContain('nie przyjmuje');
    });
});

describe('kroki opcjonalne w formularzu', () => {
    it('fromRecipe → toRequest zachowuje „opcjonalny”; nowy krok jest obowiązkowy', () => {
        const r = new RecipeDto({
            name: 'x',
            steps: [
                { stepNo: 1, section: null, text: 'a', prep: false, prepLead: null, hints: [] },
                {
                    stepNo: 2,
                    section: null,
                    text: 'b',
                    prep: true,
                    prepLead: '12 h',
                    optional: true,
                    hints: [],
                },
            ],
        } as unknown as Partial<RecipeDto>);
        const f = fromRecipe(r);
        expect(f.stepGroups[0]!.items.map((s) => s.optional)).toEqual([false, true]);
        expect(toRequest(f, 'draft').steps.map((s) => s.optional)).toEqual([false, true]);
        expect(blankStep().optional).toBe(false);
    });
});

describe('waga porcji w formularzu', () => {
    it('round trip: null ↔ empty field, number ↔ text', () => {
        const none = fromRecipe(new RecipeDto({ name: 'x' } as Partial<RecipeDto>));
        expect(none.portionWeight).toBe('');
        expect(toRequest(none, 'draft').portionWeightG).toBeNull();
        const f = fromRecipe(
            new RecipeDto({ name: 'x', portionWeightG: 350 } as Partial<RecipeDto>)
        );
        expect(f.portionWeight).toBe('350');
        expect(toRequest(f, 'draft').portionWeightG).toBe(350);
    });

    it('only whole grams 1–20 000; a typo is not saved as a number', () => {
        const f = newForm();
        f.portionWeight = '35a';
        expect(validate(f, undefined).errors.portionWeight).toBeTruthy();
        expect(toRequest(f, 'draft').portionWeightG).toBeNull();
        f.portionWeight = '20001';
        expect(validate(f, undefined).errors.portionWeight).toBeTruthy();
        f.portionWeight = ' 420 ';
        expect(validate(f, undefined).errors.portionWeight).toBeUndefined();
        expect(toRequest(f, 'draft').portionWeightG).toBe(420);
    });
});

describe('źródła w formularzu', () => {
    it('fromRecipe → toRequest: kolejność, bez pustych, null zamiast pustych', () => {
        const r = new RecipeDto({
            name: 'x',
            sources: [
                { name: 'Kenji', url: 'https://youtu.be/x?t=95', note: 'ciasto' },
                { name: 'Babcia Hela', url: null, note: null, relation: 'inspiration' },
            ],
        } as unknown as Partial<RecipeDto>);
        const f = fromRecipe(r);
        expect(f.sources.map((s) => s.name)).toEqual(['Kenji', 'Babcia Hela']);
        f.sources.push({ id: 999, relation: 'inspiration', name: ' ', url: '', note: '' });
        expect(toRequest(f, 'draft').sources).toEqual([
            { name: 'Kenji', url: 'https://youtu.be/x?t=95', note: 'ciasto', relation: 'based_on' },
            { name: 'Babcia Hela', url: null, note: null, relation: 'inspiration' },
        ]);
        expect(toRequest(newForm(), 'draft').sources).toEqual([]);
    });

    it('link bez nazwy i zły adres: błąd sekcji i błędy pól', () => {
        const f = newForm();
        f.sources = [
            { id: 1, relation: 'based_on', name: '', url: 'https://youtu.be/x', note: '' },
            { id: 2, relation: 'based_on', name: 'Pizzeria', url: 'pizzeria.pl', note: '' },
            { id: 3, relation: 'inspiration', name: '', url: '', note: '' },
        ];
        const v = validate(f, undefined);
        expect(v.errors.sources).toBe('Popraw źródła (2).');
        expect(Object.keys(v.sources)).toEqual(['sources[0].name', 'sources[1].url']);
    });
});

describe('ile zjadamy w formularzu', () => {
    it('round trip: odcedzany i część zostają, nowy wiersz = całość', () => {
        const r = new RecipeDto({
            name: 'x',
            ingredients: [
                { sortOrder: 1, key: 'a', ingredientId: 1, ingredientName: 'Kości', eatenPct: 0 },
                { sortOrder: 2, key: 'b', ingredientId: 2, ingredientName: 'Olej', eatenPct: 15 },
                { sortOrder: 3, key: 'c', ingredientId: 3, ingredientName: 'Sos sojowy' },
            ],
        } as unknown as Partial<RecipeDto>);
        const f = fromRecipe(r);
        expect(f.ingGroups[0]!.items.map((i) => i.eatenPct)).toEqual([0, 15, 100]);
        expect(toRequest(f, 'draft').ingredients.map((i) => i.eatenPct)).toEqual([0, 15, 100]);
        expect(newForm().ingGroups[0]!.items[0]!.eatenPct).toBe(100);
    });
});
