import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
    ALLERGENS,
    certainDiets,
    type DietCode,
    dishAllergens,
    dishDiets,
    groupByCodes,
    isClean,
    judge,
    labelCheck,
    whyText,
} from '../rules';

import { checked, item, without } from './helpers';

import { type ITraits, unknownTraits } from '@/data/dtos/ingredients/TraitsDto';

const cheese = checked({ milk: 'contains' }, { origin: ['dairy'], lactose: 'yes' });

it('knows the same allergens as the server', () => {
    const go = readFileSync('../db/entities/allergen.go', 'utf8');
    const listed = [...go.matchAll(/^\t\{"(\w+)", "([^"]+)"\},/gm)];
    expect(ALLERGENS).toEqual(listed.map(([, code, label]) => ({ code, label })));
});

describe('judge', () => {
    const cases: [DietCode, string, ITraits, string, string][] = [
        ['vegetarian', 'plant', checked(), 'yes', ''],
        ['vegetarian', 'nothing known', unknownTraits(), 'unknown', 'nie wiemy, z czego jest'],
        ['vegetarian', 'salt', checked({}, { origin: [] }), 'yes', ''],
        ['vegetarian', 'meat', checked({}, { origin: ['plant', 'meat'] }), 'no', 'mięso'],
        ['vegetarian', 'fish', checked({}, { origin: ['fish'] }), 'no', 'ryby i owoce morza'],
        [
            'vegetarian',
            'animal rennet',
            { ...cheese, animalRennet: 'yes' },
            'no',
            'podpuszczka zwierzęca',
        ],
        ['vegetarian', 'some rennet', cheese, 'unknown', 'nie wiemy, jaka podpuszczka'],
        ['vegetarian', 'no rennet', { ...cheese, animalRennet: 'no' }, 'yes', ''],
        ['vegetarian', 'honey', checked({}, { origin: ['honey'] }), 'yes', ''],
        ['vegetarian', '"plant" with fish', checked({ fish: 'contains' }), 'no', 'ryby'],
        [
            'vegetarian',
            'may have fish',
            checked({ fish: 'may', molluscs: 'may' }),
            'unknown',
            'może zawierać: ryby, mięczaki',
        ],
        [
            'vegetarian',
            'fish unchecked',
            without(checked(), 'fish'),
            'unknown',
            'nie sprawdzone: ryby',
        ],
        ['vegan', 'plant', checked(), 'yes', ''],
        ['vegan', 'dairy', { ...cheese, animalRennet: 'no' }, 'no', 'nabiał'],
        [
            'vegan',
            'rennet cheese',
            { ...cheese, animalRennet: 'yes' },
            'no',
            'nabiał, podpuszczka zwierzęca',
        ],
        ['vegan', 'eggs', checked({}, { origin: ['eggs'] }), 'no', 'jaja'],
        ['vegan', 'honey', checked({}, { origin: ['honey'] }), 'no', 'miód'],
        ['vegan', 'meat', checked({}, { origin: ['meat'] }), 'no', 'mięso'],
        ['vegan', '"plant" with milk', checked({ milk: 'contains' }), 'no', 'mleko'],
        ['vegan', 'may have milk', checked({ milk: 'may' }), 'unknown', 'może zawierać: mleko'],
        ['vegan', 'may have eggs', checked({ eggs: 'may' }), 'unknown', 'może zawierać: jaja'],
        ['gluten_free', 'without', checked(), 'yes', ''],
        ['gluten_free', 'with', checked({ gluten: 'contains' }), 'no', 'gluten'],
        ['gluten_free', 'may', checked({ gluten: 'may' }), 'unknown', 'może zawierać gluten'],
        ['gluten_free', 'unchecked', unknownTraits(), 'unknown', 'brak danych o glutenie'],
        ['lactose_free', 'without', checked(), 'yes', ''],
        ['lactose_free', 'with', cheese, 'no', 'laktoza'],
        [
            'lactose_free',
            'traces',
            { ...cheese, lactose: 'traces' },
            'no',
            'śladowe ilości laktozy',
        ],
        ['lactose_free', 'unchecked', unknownTraits(), 'unknown', 'brak danych o laktozie'],
    ];
    it.each(cases)('%s: %s', (diet, _, traits, verdict, reason) => {
        expect(judge(traits, diet)).toEqual({ verdict, reason });
    });

    it('a general ingredient is "yes" only when every variety is', () => {
        const general: ITraits = {
            ...checked(),
            varieties: [
                { name: 'Smakowa', traits: checked({ gluten: 'may' }) },
                { name: 'Zwykła', traits: checked({ soy: 'may' }) },
            ],
        };
        expect(judge(general, 'gluten_free')).toEqual({
            verdict: 'unknown',
            reason: 'zależy od odmiany: Smakowa',
        });
        expect(judge(general, 'vegan').verdict).toBe('yes');
        // a vegan variety doesn't make cheese vegan
        const dairy: ITraits = { ...cheese, varieties: [{ name: 'Wegański', traits: checked() }] };
        expect(judge(dairy, 'vegan').verdict).toBe('no');
    });
});

describe('dishDiets', () => {
    const chicken = item('Kurczak', checked({}, { origin: ['meat'] }));
    const spice = item('Przyprawa', unknownTraits());
    const byCode = (list: Parameters<typeof dishDiets>[0]) =>
        Object.fromEntries(dishDiets(list).map((d) => [d.code, d]));

    it('one "no" beats "unknown", one "unknown" beats "yes"', () => {
        const d = byCode([item('Papryka', checked()), spice, chicken]);
        expect(d.vegetarian).toMatchObject({ verdict: 'no', why: [{ name: 'Kurczak' }] });
        expect(d.gluten_free).toMatchObject({ verdict: 'unknown', why: [{ name: 'Przyprawa' }] });
        expect(certainDiets([item('Papryka', checked())])).toEqual([
            'vegetarian',
            'vegan',
            'gluten_free',
            'lactose_free',
        ]);
    });

    it('an optional ingredient counts the same and says it is optional', () => {
        const d = byCode([item('Papryka', checked()), { ...chicken, optional: true }]);
        expect(d.vegan!.verdict).toBe('no');
        expect(whyText(d.vegan!)).toBe('Kurczak (mięso, opcjonalny)');
    });

    it('names three ingredients, then how many more', () => {
        const many = ['a', 'b', 'c', 'd', 'e'].map((n) => item(n, unknownTraits()));
        const d = byCode([...many, item('a', unknownTraits())]);
        expect(whyText(d.gluten_free!)).toBe(
            'a (brak danych o glutenie), b (brak danych o glutenie), c (brak danych o glutenie) i 2 więcej'
        );
    });

    it('a dish without ingredients promises nothing', () => {
        expect(certainDiets([])).toEqual([]);
    });
});

describe('dishAllergens', () => {
    const pasta = item('Makaron', checked({ gluten: 'contains' }));

    it('says "none" only when everything is checked', () => {
        expect(isClean([item('Papryka', checked())])).toBe(true);
        expect(isClean([item('Kiełbasa', checked({ soy: 'may' }))])).toBe(false);
        expect(isClean([item('Curry', without(checked(), 'mustard'))])).toBe(false);
    });

    it('a draft without ingredients is not "none"', () => {
        expect(isClean([])).toBe(false);
    });

    it('does not repeat what the dish is sure to contain', () => {
        const a = dishAllergens([
            pasta,
            item('Tamari', checked({ soy: 'contains', gluten: 'may' })),
            item('Curry', without(checked(), 'gluten', 'mustard')),
        ]);
        expect(a.contains.map((c) => c.code)).toEqual(['gluten', 'soy']);
        expect(a.may).toEqual([]);
        expect(a.unknown).toEqual([{ name: 'Curry', codes: ['mustard'], optional: false }]);
    });

    it('still warns when only an optional ingredient is sure to have it', () => {
        const a = dishAllergens([
            { ...pasta, optional: true },
            item('Tamari', checked({ gluten: 'may' })),
        ]);
        expect(a.contains).toEqual([{ code: 'gluten', sources: ['Makaron'], optional: true }]);
        expect(a.may).toEqual([{ name: 'Tamari', codes: ['gluten'], optional: false }]);
    });

    it('is optional only when it is optional in every group', () => {
        const sausage = item('Kiełbasa', without(checked({ soy: 'may' }), 'gluten'));
        const twice = [{ ...sausage, optional: true }, sausage];
        const a = dishAllergens(twice);
        expect([a.may, a.unknown].map(([x]) => x!.optional)).toEqual([false, false]);
        expect(dishAllergens([twice[0]!]).may[0]!.optional).toBe(true);
        expect(dishDiets(twice).find((d) => d.code === 'gluten_free')!.why).toEqual([
            { name: 'Kiełbasa', reason: 'brak danych o glutenie', optional: false },
        ]);
    });

    it('tells "nothing checked" from "partly checked"', () => {
        const a = dishAllergens([
            item('Przyprawa', unknownTraits()),
            item('Halwa', { ...unknownTraits(), allergens: { sesame: 'contains' } }),
        ]);
        expect(a.unknown.map((u) => u.codes)).toEqual([null, null]);
    });

    it('a variety with the allergen makes the general ingredient "may"', () => {
        const general: ITraits = {
            ...checked(),
            varieties: [
                { name: 'x', traits: checked({ nuts: 'contains' }) },
                { name: 'y', traits: without(checked(), 'soy') },
            ],
        };
        const a = dishAllergens([item('Ogólny', general)]);
        expect(a.contains).toEqual([]);
        expect(a.may[0]!.codes).toEqual(['nuts']);
        expect(a.unknown[0]!.codes).toEqual(['soy']);
    });

    it('groups ingredients with the same list', () => {
        const same = checked({ soy: 'may' });
        const a = dishAllergens([
            item('A', same),
            item('B', checked({ milk: 'may' })),
            item('C', same),
        ]);
        expect(groupByCodes(a.may)).toEqual([
            { codes: ['soy'], names: ['A', 'C'] },
            { codes: ['milk'], names: ['B'] },
        ]);
    });
});

it('labelCheck: what to look for on the label', () => {
    expect(labelCheck(checked({ gluten: 'contains' }))).toBeNull();
    expect(labelCheck(without(checked({ milk: 'may' }), 'soy'))).toBe(
        'sprawdź etykietę: mleko, soja'
    );
    expect(labelCheck(unknownTraits())).toBe('sprawdź etykietę: brak danych o alergenach');
});
