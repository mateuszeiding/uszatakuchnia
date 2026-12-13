// Equipment capacity (pot, bowl, jar, container): litres for the base portion, scaled with the ingredients' multiplier.

/** Rounding step for a scaled capacity: < 1 l → 0,25; 1–10 l → 0,5; > 10 l → 1. */
const capStep = (v: number) => (v < 1 ? 0.25 : v <= 10 ? 0.5 : 1);

/** Capacity for the chosen portion: exactly the stored value at the base portion (ratio 1); otherwise
 *  capacity × ratio rounded UP to the step (the pot has to hold it). */
export function scaledCapacity(litres: number, ratio: number): number {
    if (Math.abs(ratio - 1) < 1e-9) return litres;
    const v = litres * ratio;
    const step = capStep(v);
    return Math.ceil(v / step - 1e-9) * step;
}

/** "2,5", "0,75", "4" — a Polish decimal comma, up to 2 places. */
export const fmtLitres = (v: number): string => String(+v.toFixed(2)).replace('.', ',');

/** "ok. 8 l" for the equipment list; '' without a capacity. */
export const capacityText = (litres: number | null | undefined, ratio: number): string =>
    litres ? `ok. ${fmtLitres(scaledCapacity(litres, ratio))} l` : '';

/** Litres typed in the form ("1,5", "0.75", " 4 "); null = empty; NaN = not a positive number. */
export function parseLitres(raw: string): number | null {
    const s = raw.trim().replace(',', '.');
    if (!s) return null;
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    const v = Number(s);
    return v > 0 ? v : NaN;
}

/** Litres in the free-text spec won't scale ("garnek 4 l", "2 litry"): the form warns. */
export const specHasLitres = (spec: string): boolean => /\d\s*(l|litr)/i.test(spec);
