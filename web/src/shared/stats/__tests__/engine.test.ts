import { describe, expect, it } from 'vitest';

import {
    changeWord,
    dishStats,
    type IDishStats,
    statsChangeText,
    statSentence,
    swapEffects,
    topStats,
} from '../engine';
import { FEATURES } from '../features';

import type { IStats, StatCode } from '@/data/dtos/ingredients/StatsDto';
import {
    type IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';

const NONE: IStats = { heat: 0, salt: 0, acid: 0, smoke: 0, sweet: 0, umami: 0, fat: 0 };
const st = (s: IStats = {}): IStats => ({ ...NONE, ...s });
const GRAM = { min: 1, max: 1 };
const WATER = st();

let no = 0;
const sub = (name: string, stats: IStats, more: Partial<IRecipeSubstitute> = {}) =>
    ({
        ingredientId: ++no + 1000,
        name,
        stats,
        mix: false,
        quantity: null,
        unitId: null,
        unit: null,
        gramsPerUnit: GRAM,
        ...more,
    }) as IRecipeSubstitute;
const row = (
    name: string,
    grams: number | string | null,
    stats: IStats,
    more: Partial<RecipeIngredientDto> = {}
) =>
    new RecipeIngredientDto({
        sortOrder: ++no,
        ingredientId: no,
        ingredientName: name,
        quantity: grams == null ? null : String(grams).replace('.', ','),
        unit: grams == null ? 'do smaku' : 'g',
        gramsPerUnit: grams == null ? null : GRAM,
        stats,
        ...more,
    });
const pick = (...rows: [RecipeIngredientDto, number?][]) =>
    Object.fromEntries(
        rows.map(([r, i = 0]) => [
            r.sortOrder,
            { ingredientId: r.substitutes[i]!.ingredientId, mix: r.substitutes[i]!.mix },
        ])
    );
const of = (d: IDishStats | null, code: StatCode) => d?.stats.find((s) => s.feature.code === code);
const feature = (code: StatCode) => FEATURES.find((f) => f.code === code)!;

describe('the scale', () => {
    it('is strength × grams over the weight of the dish', () => {
        const items = [row('ser', 100, st({ salt: 5, fat: 30 })), row('woda', 400, WATER)];
        const d = dishStats(items, {});
        expect(of(d, 'salt')!.now).toBe(4); // 1% of salt
        expect(of(d, 'fat')!.now).toBe(3); // 6% of fat
        expect(d!.stats.map((s) => s.feature.code)).toEqual(['salt', 'fat']); // zeros are hidden
    });

    it('is logarithmic for heat', () => {
        const heat = (shu: number) =>
            of(dishStats([row('x', 100, st({ heat: shu }))], {}), 'heat')?.now;
        expect([10, 100, 1000].map(heat)).toEqual([1, 4, 8]);
        expect(heat(0)).toBeUndefined();
    });

    it('counts only what is eaten', () => {
        const oil = (eatenPct: number) => [
            row('olej', 100, st({ fat: 100 }), { eatenPct }),
            row('ziemniaki', 90, st({ umami: 60 })),
        ];
        expect(of(dishStats(oil(10), {}), 'fat')!.now).toBe(5);
        expect(of(dishStats(oil(0), {}), 'fat')).toBeUndefined();
    });

    it('takes the middle of a range', () => {
        const items = [
            row('sól', '1–2', st({ salt: 100 }), { gramsPerUnit: { min: 5, max: 7 } }),
            row('woda', 891, WATER),
        ];
        expect(of(dishStats(items, {}), 'salt')!.now).toBe(4); // 9 g in 900 g
    });

    it('ends at 10, but the word knows the whole difference', () => {
        const items = [
            row('a', 100, st({ salt: 2 }), { substitutes: [sub('b', st({ salt: 9 }))] }),
        ];
        const s = of(dishStats(items, pick([items[0]!])), 'salt')!;
        expect([s.base, s.now, s.change!.by]).toEqual([8, 10, 28]);
        expect(statSentence(s)).toBe(
            'Słoność: najmocniejsza. Dużo bardziej słone niż w przepisie (tam: mocna).'
        );
    });

    it('has nothing to show when all are zero', () => {
        expect(dishStats([row('woda', 100, WATER)], {})).toBeNull();
        expect(dishStats([], {})).toBeNull();
    });
});

describe('swaps', () => {
    const bacon = row('boczek', 100, st({ smoke: 10, salt: 2, fat: 30 }), {
        substitutes: [
            sub('pancetta', st({ salt: 2, fat: 30 })),
            sub('słonina', st({ fat: 80 })),
            sub('wędzona pancetta', st({ smoke: 10, salt: 2.3, fat: 31 })),
        ],
    });
    const rest = row('pomidory', 900, st({ acid: 0.4 }), {
        substitutes: [sub('koncentrat wędzony', st({ acid: 0.4, smoke: 1 }))],
    });
    const dish = [bacon, rest];

    it('says what goes away and what appears', () => {
        const s = of(dishStats(dish, pick([bacon])), 'smoke')!;
        expect([s.base, s.now, s.change!.gone]).toEqual([3, 0, true]);
        expect(statSentence(s)).toBe('Dym: brak. Bez dymu (w przepisie: lekki).');
        const up = [row('a', 100, WATER, { substitutes: [sub('b', st({ heat: 30 }))] })];
        expect(of(dishStats(up, {}), 'heat')).toBeUndefined();
        const h = of(dishStats(up, pick([up[0]!])), 'heat')!;
        expect([h.base, h.now]).toEqual([0, 3]);
        expect(statSentence(h)).toBe('Ostrość: lekka. Ostrzej niż w przepisie (tam: brak).');
    });

    it('keeps the recipe’s value below the threshold', () => {
        const d = dishStats(dish, pick([bacon, 2]))!;
        expect(d.stats.every((s) => !s.change && s.now === s.base)).toBe(true);
        expect(swapEffects(dish, bacon, bacon.substitutes[2]!)).toBeNull();
        // fat moves by 2.5 degrees with 1 kg, by 0.5 with five times more of the rest
        const thin = [bacon, row('woda', 4000, WATER)];
        expect(
            swapEffects(dish, bacon, bacon.substitutes[1]!)!.changes.map((c) => c.feature.code)
        ).toEqual(['salt', 'smoke', 'fat']);
        expect(
            swapEffects(thin, bacon, bacon.substitutes[1]!)?.changes.map((c) => c.feature.code)
        ).not.toContain('fat');
    });

    it('adds several swaps up, also opposite ones', () => {
        const both = of(dishStats(dish, pick([bacon], [rest])), 'smoke')!;
        expect(both.change).toBeNull(); // −3 and +2.7
        expect(both.now).toBe(both.base);
        expect(dishStats(dish, {})).toEqual(
            dishStats(dish, { 9999: { ingredientId: 1, mix: false } })
        );
    });

    it('in the chooser compares this swap alone', () => {
        const [e] = swapEffects(dish, bacon, bacon.substitutes[0]!)!.changes;
        expect(changeWord(e!.feature, e!.change)).toBe('bez dymu');
        expect(swapEffects(dish, bacon, null)).toBeNull();
    });

    it('takes half of each in "pół na pół" and the substitute’s own amount', () => {
        const a = row('a', 100, st({ smoke: 4 }), {
            substitutes: [
                sub('b', WATER, { mix: true }),
                sub('c', st({ smoke: 4 }), {
                    quantity: '2',
                    unitId: 7,
                    gramsPerUnit: { min: 100, max: 100 },
                }),
            ],
        });
        const items = [a, row('woda', 100, WATER)];
        expect(of(dishStats(items, {}), 'smoke')!.now).toBe(6);
        expect(of(dishStats(items, pick([a])), 'smoke')!.now).toBe(3);
        expect(of(dishStats(items, pick([a, 1])), 'smoke')!.now).toBe(8);
    });
});

describe('"do smaku"', () => {
    const salt = row('sól', null, st({ salt: 100 }));
    const cheese = row('pecorino', null, st({ salt: 5, fat: 30 }), {
        substitutes: [
            sub('parmezan', st({ salt: 1.5, fat: 30 })),
            sub('grana', st({ salt: 4.8, fat: 30 })),
        ],
    });
    const pasta = row('makaron', 500, st({ umami: 50 }));

    it('replaces the end of the scale', () => {
        const s = of(dishStats([pasta, salt], {}), 'salt')!;
        expect([s.now, s.taste]).toEqual([0, true]);
        expect(statSentence(s)).toBe('Słoność: do smaku.');
        const more = of(dishStats([pasta, salt, row('sos', 50, st({ salt: 14 }))], {}), 'salt')!;
        expect(statSentence(more)).toBe('Słoność: średnia, plus do smaku.');
    });

    it('isn’t about ingredients that hardly have it', () => {
        expect(
            of(dishStats([pasta, row('nać', null, st({ salt: 0.1 }))], {}), 'salt')
        ).toBeUndefined();
    });

    it('swapped: a direction without a scale stays in the chooser', () => {
        const c = row('ser', null, st({ salt: 5 }), {
            substitutes: [sub('wędzony ser', st({ salt: 5, smoke: 10 }))],
        });
        const d = dishStats([pasta, c], pick([c]))!;
        expect(d.stats.map((s) => s.feature.code)).toEqual(['salt', 'umami']);
        expect(swapEffects([pasta, c], c, c.substitutes[0]!)!.changes[0]!.feature.code).toBe(
            'smoke'
        );
    });

    it('swapped: only the direction, the icons stay', () => {
        const s = of(dishStats([pasta, cheese], pick([cheese])), 'salt')!;
        expect([s.base, s.now, s.taste, s.change!.directionOnly]).toEqual([0, 0, true, true]);
        expect(statSentence(s)).toBe('Słoność: do smaku. Mniej słone niż w przepisie.');
        expect(swapEffects([pasta, cheese], cheese, cheese.substitutes[1]!)).toBeNull();
    });
});

describe('what we don’t know', () => {
    const sausage = row('kiełbasa', 100, st({ salt: 2, smoke: 10 }), {
        substitutes: [sub('kiełbasa roślinna', { salt: 2 })],
    });
    const base = row('papryka', 500, st({ sweet: 4 }));

    it('a substitute without data: as in the recipe, and it’s named', () => {
        const d = dishStats([sausage, base], pick([sausage]))!;
        expect(d.stats).toEqual(dishStats([sausage, base], {})!.stats);
        expect(d.skipped).toEqual(['kiełbasa roślinna']);
        expect(swapEffects([sausage, base], sausage, sausage.substitutes[0]!)).toEqual({
            changes: [],
            unknown: true,
        });
    });

    it('an ingredient without data is named, up to a quarter of the weight', () => {
        const mystery = (g: number) => [
            sausage,
            base,
            row('tofu', g, { salt: 0 }),
            row('woda', 5000, WATER),
        ];
        expect(dishStats(mystery(190), {})!.skipped).toEqual(['tofu']);
        expect(dishStats(mystery(210), {})).toBeNull(); // the water doesn't help
        expect(swapEffects(mystery(210), sausage, sausage.substitutes[0]!)).toBeNull();
    });

    it('something without a conversion is named only when it matters', () => {
        const loose = (stats: IStats) =>
            row('coś', 1, stats, { unit: 'garść', gramsPerUnit: null });
        expect(dishStats([sausage, base, loose(st({ umami: 20 }))], {})!.skipped).toEqual([]);
        expect(dishStats([sausage, base, loose(st({ heat: 30000 }))], {})!.skipped).toEqual([
            'coś',
        ]);
    });

    it('an older API without stats shows nothing', () => {
        expect(
            dishStats([new RecipeIngredientDto({ quantity: '1', gramsPerUnit: GRAM })], {})
        ).toBeNull();
    });
});

it('tells only what changed after a swap', () => {
    const a = row('a', 100, st({ smoke: 1, salt: 1 }), {
        substitutes: [sub('b', st({ salt: 1 }))],
    });
    const [before, after] = [dishStats([a], {}), dishStats([a], pick([a]))];
    expect(statsChangeText(before, after)).toBe('Dym: brak. Bez dymu (w przepisie: lekki).');
    expect(statsChangeText(after, before)).toBe('Dym: lekki.');
    expect(statsChangeText(before, before)).toBe('');
});

it('shows the changed and the strongest traits first, in the fixed order', () => {
    const stat = (i: number, now: number, changed = false) => ({
        feature: { ...feature('salt'), code: String(i) as StatCode },
        base: now,
        now,
        taste: false,
        change: changed ? { by: 1, gone: false, directionOnly: true } : null,
    });
    const ten = [2, 4, 3, 2, 4, 6, 5, 1, 2, 3].map((v, i) => stat(i, v, i === 7));
    expect(topStats(ten, 6).map((s) => +s.feature.code)).toEqual([1, 2, 4, 5, 6, 7]);
    expect(topStats(ten, 9)).toHaveLength(10); // no button for just one more
    expect(topStats(ten.slice(0, 7), 6)).toHaveLength(7);
});
