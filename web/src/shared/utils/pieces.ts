// Approximate pieces next to grams: "75 g · ok. 1 mała", "400 g · ok. 0,25–0,5 sztuki".
// Only a hint: grams stay the amount, and macros, portion weight and allergens never read it.
// Needs a quantity in g / kg and the ingredient's "sztuka" conversion (other count units don't matter).

import { fmtNum, pluralPL } from '@/shared/utils/quantity';

export interface IPieceSize {
    /** Name for 1 / 2–4 / 5+ ("mała", "małe", "małych"). */
    forms: [string, string, string];
    gramsMin: number;
    gramsMax: number;
    isDefault: boolean;
}

/** Weight of one "sztuka" (as bought) with optional named sizes in the author's order. */
export interface IPiece {
    gramsMin: number;
    gramsMax: number;
    sizes: IPieceSize[];
}

/** `page`: recipe and cooking mode. `shop`: whole pieces to buy, rounded up, at least 1. */
export type PiecesMode = 'page' | 'shop';

/** "ok. {qty} {form}"; apart, so the number doesn't wrap. */
export interface IPiecesHint {
    qty: string;
    form: string;
}

/** The unit whose conversion the hint uses, by dictionary name (like entities.PieceUnitName in the API). */
export const PIECE_UNIT = 'sztuka';
const PIECE_FORMS: IPieceSize['forms'] = ['sztuka', 'sztuki', 'sztuk'];
const GRAMS: Record<string, number> = { g: 1, kg: 1000 };
const EPS = 1e-9;

const fmt = (n: number) => String(+n.toFixed(2)).replace('.', ',');
/** Inflection; a fraction takes the 2–4 form ("0,5 sztuki"). */
const inflect = (n: number, f: IPieceSize['forms']) =>
    Number.isInteger(n) ? pluralPL(n, ...f) : f[1];

/** Rounded to a step that fits an estimate: < 1 → 0,25; 1–3 → 0,5; > 3 → 1; at least 0,25. */
function round(v: number): number {
    const step = v < 1 ? 0.25 : v <= 3 ? 0.5 : 1;
    return Math.max(0.25, Math.round(v / step) * step);
}

/** How many whole pieces of the size make g grams; null = the size doesn't fit. */
function countOf(s: IPieceSize, g: number): number | null {
    const n = Math.round(g / ((s.gramsMin + s.gramsMax) / 2));
    return n >= 1 && n * s.gramsMin <= g + EPS && g <= n * s.gramsMax + EPS ? n : null;
}

const hint = (lo: number, hi: number, forms: IPieceSize['forms']): IPiecesHint => ({
    qty: lo === hi ? fmt(hi) : `${fmt(lo)}–${fmt(hi)}`,
    form: inflect(hi, forms),
});

/** Pieces for gMin…gMax grams (a range in the recipe; usually one number); null = no hint.
 *  Sizes first (the default one, then in order): the first that gives whole pieces. Otherwise the range from
 *  the conversion, without a size name. */
export function pieces(
    piece: IPiece | null,
    mode: PiecesMode,
    gMin: number,
    gMax = gMin
): IPiecesHint | null {
    if (!piece || !(piece.gramsMin > 0) || !(gMax > 0)) return null;
    // in the store the upper end is what has to be enough
    const from = mode === 'shop' ? gMax : gMin;
    const sizes = [
        ...piece.sizes.filter((s) => s.isDefault),
        ...piece.sizes.filter((s) => !s.isDefault),
    ];
    for (const s of sizes) {
        const lo = countOf(s, from);
        const hi = countOf(s, gMax);
        if (lo != null && hi != null) return hint(lo, hi, s.forms);
    }
    const hi = gMax / piece.gramsMin;
    if (mode === 'shop') {
        const n = Math.max(1, Math.ceil(hi - EPS));
        return hint(n, n, PIECE_FORMS);
    }
    if (hi < 0.25 - EPS) return null;
    return hint(round(from / piece.gramsMax), round(hi), PIECE_FORMS);
}

export const piecesText = (h: IPiecesHint | null): string => (h ? `ok. ${h.qty} ${h.form}` : '');

/** Grams of a quantity as displayed (fmtNum rounds: 83 g → 85), so the hint matches the visible number;
 *  null = not g / kg. */
export function shownGrams(v: number, unit: string): number | null {
    const f = GRAMS[unit];
    if (!f) return null;
    return Math.round(Number(fmtNum(v, unit).replace(',', '.')) * f * 1000) / 1000;
}
