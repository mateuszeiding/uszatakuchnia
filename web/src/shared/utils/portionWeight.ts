// Cooked weight next to the macros: how much to put on the plate for the values to hold.
// The author gives one number (recipes.portion_weight_g): a cooked serving (servings), a cooked base-size piece
// (sized) or the whole cooked form (form). It scales like the per-piece macros (pieceMacroFactor).

import {
    effectiveMode,
    type IPortionRecipe,
    pieceMacroFactor,
    portionOf,
    type SizeChoice,
} from '@/shared/utils/portion';

/** "≈ 350 g" to 10 g; from 1 kg "1,4 kg" / "1,05 kg" to 50 g. */
export function fmtWeight(g: number): string {
    const tens = Math.round(g / 10) * 10;
    if (tens < 1000) return `${Math.max(tens, 10)} g`;
    const kg = Math.round(g / 50) * 50;
    return `${String(kg / 1000).replace('.', ',')} kg`;
}

/**
 * Grams of one "per" unit of the macro card (a serving, a piece of the chosen size, a piece of the reader's form,
 * or the whole form when it has no pieces) and of the whole dish (× wholeN, the card's count). Null = no weight given.
 */
export function portionWeight(
    r: IPortionRecipe & { portionWeightG?: number | null },
    size: SizeChoice | null,
    wholeN: number
): { per: number; whole: number } | null {
    const w = r.portionWeightG;
    if (!w || w <= 0) return null;
    let base = w;
    if (effectiveMode(r) === 'form') {
        const pieces = portionOf(r).form?.pieces;
        if (pieces) base = w / pieces;
    }
    const per = base * pieceMacroFactor(r, size);
    return { per, whole: per * wholeN };
}

/**
 * The form hint "Z surowych składników": the raw recipe weight per what the field asks for — a serving, a base-size
 * piece (the quantities are for all the recipe's pieces, so ÷ servings) or the whole form. Null = can't tell.
 */
export function rawPerField(
    grams: { min: number; max: number } | null,
    mode: 'servings' | 'sized' | 'form',
    servings: number
): number | null {
    if (!grams) return null;
    const mid = (grams.min + grams.max) / 2;
    if (mode === 'form') return mid;
    return servings > 0 ? mid / servings : null;
}
