import { describe, expect, it } from 'vitest';

import type { IPortionRecipe } from '../portion';
import { fmtWeight, portionWeight, rawPerField } from '../portionWeight';

const servings = (w: number | null): IPortionRecipe & { portionWeightG: number | null } => ({
    servings: 4,
    portion: null,
    portionWeightG: w,
});

const pizza = {
    servings: 2,
    portionWeightG: 410,
    portion: {
        mode: 'sized' as const,
        pieceUnit: null,
        sizes: [
            { diameterCm: 25, doughG: 190, isBase: false },
            { diameterCm: 30, doughG: 255, isBase: true },
        ],
        form: null,
    },
};

const cake = (pieces: number | null) => ({
    servings: 0,
    portionWeightG: 2100,
    portion: {
        mode: 'form' as const,
        pieceUnit: null,
        sizes: [],
        form: { shape: 'round' as const, dCm: 24, aCm: null, bCm: null, pieces },
    },
});

describe('fmtWeight', () => {
    it('10 g steps under 1 kg, then kg with a comma in 50 g steps', () => {
        expect(fmtWeight(347)).toBe('350 g');
        expect(fmtWeight(994)).toBe('990 g');
        expect(fmtWeight(996)).toBe('1 kg');
        expect(fmtWeight(1400)).toBe('1,4 kg');
        expect(fmtWeight(1430)).toBe('1,45 kg');
        expect(fmtWeight(1060)).toBe('1,05 kg');
        expect(fmtWeight(3)).toBe('10 g');
    });
});

describe('portionWeight', () => {
    it('no weight → nothing', () => {
        expect(portionWeight(servings(null), null, 4)).toBeNull();
    });
    it('servings: the serving stays, the whole follows the counter', () => {
        expect(portionWeight(servings(350), null, 6)).toEqual({ per: 350, whole: 2100 });
    });
    it('sized: by dough mass of the chosen size', () => {
        const w = portionWeight(pizza, { n: 3, d: 25 }, 3)!;
        expect(w.per).toBeCloseTo((410 * 190) / 255);
        expect(w.whole).toBeCloseTo(((410 * 190) / 255) * 3);
        expect(portionWeight(pizza, { n: 2, d: 30 }, 2)).toEqual({ per: 410, whole: 820 });
    });
    it('form: per piece = whole form / pieces, scaled by the area', () => {
        expect(portionWeight(cake(12), { shape: 'round', d: 24 }, 12)).toEqual({
            per: 175,
            whole: 2100,
        });
        const big = portionWeight(cake(12), { shape: 'round', d: 26 }, 12)!;
        expect(big.whole).toBeCloseTo(2100 * (26 / 24) ** 2);
    });
    it('form without pieces: the whole form', () => {
        expect(portionWeight(cake(null), { shape: 'round', d: 24 }, 1)).toEqual({
            per: 2100,
            whole: 2100,
        });
    });
});

describe('rawPerField', () => {
    it('per serving / per base piece / the whole form', () => {
        expect(rawPerField({ min: 1600, max: 1760 }, 'servings', 4)).toBe(420);
        expect(rawPerField({ min: 830, max: 830 }, 'sized', 2)).toBe(415);
        expect(rawPerField({ min: 2100, max: 2100 }, 'form', 0)).toBe(2100);
        expect(rawPerField({ min: 100, max: 100 }, 'servings', 0)).toBeNull();
        expect(rawPerField(null, 'form', 1)).toBeNull();
    });
});
