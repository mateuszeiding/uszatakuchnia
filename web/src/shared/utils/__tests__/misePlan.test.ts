import { describe, expect, it } from 'vitest';

import {
    about,
    ahead,
    cells,
    cellUnit,
    type IPlanItem,
    type IPlanRecipe,
    laterItems,
    legend,
    type MiseWhen,
    plan,
    span,
    type StepTime,
    windowFoot,
    windowTitle,
} from '../misePlan';

const item = (key: string, before: number, when: MiseWhen | null = null): IPlanItem => ({
    key,
    before,
    when,
});

// the three recipes of the design (os-main.jsx: lec, rag, kur)
const leczo: IPlanRecipe = {
    time: [[5, 5], [10, 10], [0, 0], [20, 25], [5, 5], null],
    items: [
        item('cebula', 1),
        item('czosnek', 2),
        item('myśliwska', 2),
        item('podsuszana', 2),
        item('papryka', 3),
        item('pomidory', 3),
        item('oregano', 5),
    ],
};
const ragu: IPlanRecipe = {
    time: [null, [4, 5], null, null, null, null, [120, 120], null, null],
    items: [
        item('boczek', 1),
        item('cebula', 2),
        item('marchew', 2),
        item('seler', 2),
        item('bazylia', 6),
        item('parmezan', 9),
        item('makaron', 9, 'fresh'),
    ],
};
const kurczak: IPlanRecipe = {
    time: [[10, 15], null, null, [3, 4], [4, 6], [2, 3], [1, 2], null],
    optional: [4],
    items: [
        item('kurczak', 1),
        item('boczniaki', 4, 'start'),
        ...['marchew', 'papryka', 'czosnek', 'imbir', 'dymka', 'chili'].map((k) => item(k, 5)),
        item('sos', 7),
    ],
};

const keys = (items: IPlanItem[]) => items.map((m) => m.key);
const view = (r: IPlanRecipe) => {
    const p = plan(r);
    return {
        day: keys(p.day),
        start: keys(p.start),
        fresh: keys(p.fresh),
        windows: p.windows.map((w) => [
            windowTitle(w),
            windowFoot(w).join(' | '),
            ...keys(w.items),
        ]),
    };
};
/** Steps with one time each, n things for the last one. */
const one = (time: StepTime[], n: number, when: MiseWhen | null = null): IPlanRecipe => ({
    time,
    items: Array.from({ length: n }, (_, i) => item(`x${i}`, time.length + 1, when)),
});

describe('span', () => {
    it('sums both ends; a moment is known, a missing time is a gap', () => {
        expect(span(leczo, 1, 5)).toEqual({ lo: 35, hi: 40, gap: false, opt: [] });
        expect(span(leczo, 1, 7)).toMatchObject({ lo: 40, hi: 45, gap: true });
        expect(span(leczo, 3, 4)).toEqual({ lo: 0, hi: 0, gap: false, opt: [] });
    });
    it('an optional step counts only while it is on the screen', () => {
        expect(span(kurczak, 4, 6)).toEqual({ lo: 4, hi: 6, gap: false, opt: [4] });
        expect(span(kurczak, 4, 6, true)).toEqual({ lo: 7, hi: 10, gap: false, opt: [] });
    });
    it('a step done ahead never counts', () => {
        const r = { ...kurczak, prep: { 1: 'Dzień wcześniej' } };
        expect(span(r, 1, 2, true)).toEqual({ lo: 0, hi: 0, gap: false, opt: [] });
    });
});

describe('plan', () => {
    it('leczo: exactly as accepted', () => {
        expect(view(leczo)).toEqual({
            day: [],
            start: ['cebula', 'czosnek', 'myśliwska', 'podsuszana'],
            fresh: [],
            windows: [
                ['Masz ok. 15 min', 'do kroku 3', 'papryka', 'pomidory'],
                ['Masz ok. 20–25 min', 'do kroku 5 | ok. 35–40 min od startu', 'oregano'],
            ],
        });
    });
    it('ragù: a certain minimum, no deadline from the start, pasta apart', () => {
        expect(view(ragu)).toEqual({
            day: [],
            start: ['boczek', 'cebula', 'marchew', 'seler', 'bazylia'],
            fresh: ['makaron'],
            windows: [['Masz co najmniej ok. 2 godz.', 'do kroku 9', 'parmezan']],
        });
    });
    it('kurczak: quick frying leaves almost everything before the start', () => {
        expect(view(kurczak).windows).toEqual([
            ['Masz co najmniej ok. 15 min', 'do kroku 7 | bez opcjonalnego kroku 4', 'sos'],
        ]);
        expect(plan(kurczak).start).toHaveLength(8);
    });
    it('things for a step done ahead stand apart', () => {
        const p = plan({ ...kurczak, prep: { 1: 'Dzień wcześniej' } });
        expect(keys(p.day)).toEqual(['kurczak']);
        expect(keys(p.start)).not.toContain('kurczak');
    });
    it('no times at all: everything before the start', () => {
        const p = plan({ ...leczo, time: leczo.time.map(() => null) });
        expect(p.windows).toEqual([]);
        expect(p.start).toHaveLength(7);
    });
    it('threshold: 10 min and 5 min for each thing, by the lower number', () => {
        const waits = (time: StepTime, n: number) => plan(one([time], n)).windows.length === 1;
        expect(waits([9, 30], 1)).toBe(false);
        expect(waits([10, 10], 1)).toBe(true);
        expect(waits([10, 10], 2)).toBe(true);
        expect(waits([14, 40], 3)).toBe(false);
        expect(waits([15, 15], 3)).toBe(true);
    });
    it("the author's choice wins over the threshold", () => {
        const forced = plan(one([[5, 5]], 1, 'later'));
        expect(forced.windows.map((w) => [windowTitle(w), windowFoot(w)])).toEqual([
            ['Przed krokiem 2', []],
        ]);
        expect(plan(one([[60, 60]], 1, 'start')).windows).toEqual([]);
    });
    it('an optional step is out of the sum and named under the window', () => {
        const w = plan({
            ...one(
                [
                    [15, 15],
                    [10, 10],
                ],
                1
            ),
            optional: [2],
        }).windows[0]!;
        expect(windowTitle(w)).toBe('Masz ok. 15 min');
        expect(windowFoot(w)).toEqual(['do kroku 3', 'bez opcjonalnego kroku 2']);
    });
});

it('about: always "ok."; exact to 10, by 5, from 90 by half an hour; down and up', () => {
    expect(about(5, 5)).toBe('ok. 5 min');
    expect(about(7, 10)).toBe('ok. 7–10 min');
    expect(about(12, 13)).toBe('ok. 10–15 min');
    expect(about(20, 25)).toBe('ok. 20–25 min');
    expect(about(70, 100)).toBe('ok. 1–2 godz.');
    expect(about(120, 150)).toBe('ok. 2–2,5 godz.');
    expect(about(120, 0, true)).toBe('co najmniej ok. 2 godz.');
    expect(about(17, 40, true)).toBe('co najmniej ok. 15 min');
});

describe('the bar', () => {
    const w = (lo: number, hi: number, gap = false) => ({ lo, hi, gap, opt: [] });
    it('5 min cells, 30 when some window is over an hour', () => {
        expect(cellUnit([w(15, 15), w(20, 25)])).toBe(5);
        expect(cellUnit([w(15, 15), w(50, 65)])).toBe(30);
        expect(cellUnit([])).toBe(5);
    });
    it('certain and possible cells; the longer window has more of them', () => {
        expect(cells(w(15, 15), 5)).toEqual(['sure', 'sure', 'sure']);
        expect(cells(w(20, 25), 5)).toEqual(['sure', 'sure', 'sure', 'sure', 'maybe']);
        expect(cells(w(120, 120, true), 30)).toHaveLength(4);
    });
    it('cells already past in cooking mode', () => {
        expect(cells(w(15, 15), 5, 10)).toEqual(['past', 'sure', 'sure']);
        expect(cells(w(15, 15), 5, 40)).toEqual(['sure', 'sure', 'sure']);
    });
    it('legend only for other cells or a dashed one', () => {
        expect(legend(plan(leczo).windows)).toBe('');
        expect(legend(plan(ragu).windows)).toBe(
            '1 kratka to ok. 30 min. Przerywana: krok bez podanego czasu.'
        );
    });
});

describe('next to the steps', () => {
    it('things from before the start never come back', () => {
        expect(keys(laterItems(leczo))).toEqual(['papryka', 'pomidory', 'oregano']);
        expect(keys(laterItems(ragu))).toEqual(['parmezan', 'makaron']);
        expect(keys(laterItems(kurczak))).toEqual(['sos']);
    });
    const at = (r: IPlanRecipe, n: number, done: string[] = []) => {
        const a = ahead(r, n, done);
        return a && [a.title, a.known, a.left, ...keys(a.items)];
    };
    it('time left is counted from the start of the step on the screen', () => {
        expect(at(leczo, 1)).toEqual(['Masz jeszcze ok. 15 min', true, 15, 'papryka', 'pomidory']);
        expect(at(leczo, 2, ['papryka'])).toEqual([
            'Masz jeszcze ok. 10 min',
            true,
            10,
            'pomidory',
        ]);
        expect(at(leczo, 2, ['papryka', 'pomidory'])).toEqual([
            'Masz jeszcze ok. 30–35 min',
            true,
            35,
            'oregano',
        ]);
        expect(at(leczo, 5)).toBeNull();
    });
    it('a moment before the step, and an unknown time', () => {
        const r = { ...leczo, items: [item('x', 4, 'later' as const)] };
        expect(at(r, 3)).toEqual(['Potrzebne zaraz, w kroku 4', false, 0, 'x']);
        expect(at(ragu, 8)).toEqual(['Potrzebne przed krokiem 9', false, 0, 'parmezan', 'makaron']);
    });
    it('what cannot be done ahead shows only in the step right before', () => {
        expect(at(ragu, 7)).toEqual([
            'Masz jeszcze co najmniej ok. 2 godz.',
            true,
            120,
            'parmezan',
        ]);
        expect(at(ragu, 7, ['parmezan'])).toBeNull();
        expect(at(ragu, 8, ['parmezan'])).toEqual([
            'Potrzebne przed krokiem 9',
            false,
            0,
            'makaron',
        ]);
    });
});
