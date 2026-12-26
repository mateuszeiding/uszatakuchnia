import { describe, expect, it } from 'vitest';

import type { IMiseTile } from '../mise';
import {
    type IMeasure,
    sideBySide,
    stackedScale,
    tileColumns,
    tileNeed,
    tileRows,
} from '../miseLayout';
import type { IWindow } from '../misePlan';

const m: IMeasure = {
    pad: 24,
    amount: (s) => s.length * 9.6,
    name: (s) => s.length * 8.4,
    how: (s) => s.length * 7,
};
const tile = (qty: string, name = 'x', wide = false): IMiseTile => ({
    key: name + qty,
    before: 1,
    when: null,
    name,
    parts: qty ? [{ qty, name }] : [],
    wide,
    how: null,
    optional: false,
    swap: null,
});
const win = (lo: number, hi: number, ...items: IMiseTile[]): IWindow<IMiseTile> => ({
    lo,
    hi,
    gap: false,
    opt: [],
    before: 3,
    items,
    end: null,
});
const leczo = [
    win(15, 15, tile('900 g', 'papryka'), tile('900 g', 'pomidory')),
    win(20, 25, tile('1 garść', 'oregano')),
];

describe('columns', () => {
    it('4 in a wide card, 2 on a phone', () => {
        const items = [tile('350 g'), tile('100–150 g')];
        expect(tileColumns(items, 594, true, m)).toBe(4);
        expect(tileColumns(items, 317, false, m)).toBe(2);
    });
    it('fewer when an amount or a word would break', () => {
        expect(tileColumns([tile('100–150 g')], 437, true, m)).toBe(3);
        expect(tileColumns([tile('2700–3000 g')], 290, false, m)).toBe(1);
        expect(tileColumns([tile('1 g', 'najdłuższesłowo')], 290, false, m)).toBe(1);
    });
    it('rows; a wide tile takes its own', () => {
        const w = { wide: true };
        const s = { wide: false };
        expect(tileRows([s, s, s], 2)).toBe(2);
        expect(tileRows([s, w, s], 2)).toBe(3);
        expect(tileRows([w], 3)).toBe(1);
        expect(tileRows([], 3)).toBe(0);
    });
});

describe('windows side by side', () => {
    it('leczo: tiles of the same width in both, a longer bar for the longer window', () => {
        const s = sideBySide(leczo, 622, m)!;
        expect(s.widths[1]!).toBeGreaterThan(s.widths[0]!);
        expect(s.widths[0]! + s.widths[1]! + 14).toBeCloseTo(622);
        expect(s.tiles[0]).toBeCloseTo(s.tiles[1]!);
        expect(s.rows).toBe(1);
    });
    it('each at least 200 px, however short the window', () => {
        const s = sideBySide([win(10, 10, tile('1 g')), win(120, 120, tile('1 g'))], 622, m)!;
        expect(s.widths[0]).toBe(200);
    });
    it('one under another: three windows, a narrow card, a long amount', () => {
        expect(sideBySide([...leczo, win(10, 10, tile('1 g'))], 900, m)).toBeNull();
        expect(sideBySide(leczo, 470, m)).toBeNull();
        const long = [win(15, 15, tile('2700–3000 g'), tile('1 g')), leczo[1]!];
        expect(sideBySide(long, 622, m)).toBeNull();
    });
    it('no tile gets narrower than its text', () => {
        for (let width = 480; width < 900; width += 10) {
            const s = sideBySide(leczo, width, m);
            if (!s) continue;
            leczo.forEach((w, i) =>
                w.items.forEach((t) => expect(s.tiles[i]!).toBeGreaterThanOrEqual(tileNeed(t, m)))
            );
        }
    });
});

it('one under another: one scale, the longest bar at most 330 px, short windows ignored', () => {
    const px = stackedScale(leczo, [1, 1], 92);
    expect(px * 25).toBeLessThanOrEqual(330);
    expect(px * 15).toBeCloseTo(126);
    expect(stackedScale([win(5, 5, tile('1 g'))], [1], 92)).toBe(0);
    expect(stackedScale([win(120, 120, tile('1 g')), win(10, 10)], [1, 1], 92) * 120).toBe(330);
});
