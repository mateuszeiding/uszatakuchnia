// Ingredient substitutes: the chosen recipe variant.
// The choice lives in uk:progress:<id>.subs (sortOrder → { ingredientId, mix }). A stale entry
// (the row or the substitute is gone from the recipe) is skipped; the recipe then looks as if nothing was chosen.

import type { ISubChoice } from '@/composables/useCookingProgress';
import type { IKnowledgeCardRef } from '@/data/dtos/knowledge/KnowledgeDto';
import type {
    IRecipeSubstitute,
    RecipeIngredientDto,
    SubRating,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { capitalize } from '@/shared/utils/knowledge';
import {
    type IRecipeNutrition,
    isUnreliable,
    type NutrientKey,
    type SumRange,
} from '@/shared/utils/nutrition';
import { type IPiece, type IPiecesHint, pieces, shownGrams } from '@/shared/utils/pieces';
import { parseQty, scaleQuantity } from '@/shared/utils/quantity';

export type SubsMap = Record<number, ISubChoice>;

/** The row's chosen substitute, or null (main ingredient / stale entry). */
export function chosenSub(ing: RecipeIngredientDto, subs: SubsMap): IRecipeSubstitute | null {
    const c = subs[ing.sortOrder];
    if (!c) return null;
    return (
        ing.substitutes.find((s) => s.ingredientId === c.ingredientId && s.mix === c.mix) ?? null
    );
}

/** Current choices (sortOrder → substitute), without stale entries. */
export function activeSubs(
    items: RecipeIngredientDto[],
    subs: SubsMap
): Map<number, IRecipeSubstitute> {
    const out = new Map<number, IRecipeSubstitute>();
    for (const ing of items) {
        const s = chosenSub(ing, subs);
        if (s) out.set(ing.sortOrder, s);
    }
    return out;
}

export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Option name: the main ingredient, a substitute or a mix "Wołowina + wieprzowina mielona". */
export function optionName(ing: RecipeIngredientDto, sub: IRecipeSubstitute | null): string {
    if (!sub) return ing.ingredientName;
    return sub.mix ? `${ing.ingredientName} + ${lowerFirst(sub.name)}` : sub.name;
}

// ─── Rating and description of an option ───────────────────────────────────────

/** In the order the chooser lists them. */
export const SUB_RATINGS: { value: SubRating; label: string; hint: string }[] = [
    { value: 'good', label: 'dobry', hint: 'przepis wyjdzie jak trzeba' },
    {
        value: 'medium',
        label: 'średni',
        hint: 'zadziała, ale wyjdzie trochę gorzej albo inaczej',
    },
    { value: 'fallback', label: 'awaryjny', hint: 'tylko gdy nie masz nic innego' },
];

/** "dobry" / "średni" / "awaryjny"; null = not rated. */
export const ratingLabel = (r: SubRating | null): string | null =>
    SUB_RATINGS.find((x) => x.value === r)?.label ?? null;

/** 0 good, 1 medium, 2 fallback, 3 not rated. */
export function ratingRank(r: SubRating | null): number {
    const i = SUB_RATINGS.findIndex((x) => x.value === r);
    return i < 0 ? SUB_RATINGS.length : i;
}

/** Best first, not rated last; the author's order inside a rating. */
export const byRating = <T extends { rating: SubRating | null }>(subs: T[]): T[] =>
    [...subs].sort((a, b) => ratingRank(a.rating) - ratingRank(b.rating));

/** What the option is and what it's for; half and half describes the substitute. '' = nothing to say. */
export function optionAbout(ing: RecipeIngredientDto, sub: IRecipeSubstitute | null): string {
    if (!sub) return ing.about ?? '';
    if (!sub.mix) return sub.about ?? '';
    return sub.about
        ? `Po połowie. ${capitalize(sub.name)}: ${lowerFirst(sub.about)}`
        : 'Po połowie.';
}

/** The option's name in pieces, each with its ingredient's knowledge card: joined with " + " they give optionName. */
export function nameParts(
    ing: RecipeIngredientDto,
    sub: IRecipeSubstitute | null
): { text: string; card: IKnowledgeCardRef | null }[] {
    const main = { text: ing.ingredientName, card: ing.card };
    if (!sub) return [main];
    return sub.mix
        ? [main, { text: lowerFirst(sub.name), card: sub.card }]
        : [{ text: sub.name, card: sub.card }];
}

/** Option allergens (mix = main + substitute). */
export function optionAllergens(ing: RecipeIngredientDto, sub: IRecipeSubstitute | null): string[] {
    if (!sub) return ing.allergens;
    return sub.mix ? [...new Set([...ing.allergens, ...sub.allergens])] : sub.allergens;
}

// ─── The chosen variant's parts: the one place that says what to measure ───────
// Used by the ingredient list, the chooser, the step refs, macros (effectiveLines), the shopping list and cooking mode.

/** The substitute has its own quantity and unit (otherwise it takes the row's). */
export const hasOwnAmount = (sub: IRecipeSubstitute | null | undefined): boolean =>
    !!sub && sub.quantity != null && sub.unitId != null;

/** One part of a variant: what to measure, in which unit, for the whole recipe at base portion. */
export interface IVariantPart {
    ingredientId: number;
    name: string;
    /** Quantity text as in the row ("165", "0,5", "2–3"); null = none. */
    quantity: string | null;
    unitId: number | null;
    unit: string | null;
    /** Share of `quantity` the variant takes: 1, or 0.5 for each half of "pół na pół". */
    factor: number;
    /** The row's main ingredient (otherwise the substitute). */
    main: boolean;
    /** Weight of one piece of this part's ingredient (partPieces). */
    piece: IPiece | null;
}

/** Parts of a variant: 1 (main ingredient / substitute) or 2 (half and half: main, then substitute).
 *  A substitute's own amount is the full amount; half and half takes half of each. `eatenPct` stays the row's. */
export function variantParts(
    ing: RecipeIngredientDto,
    sub: IRecipeSubstitute | null
): IVariantPart[] {
    const main: IVariantPart = {
        ingredientId: ing.ingredientId,
        name: ing.ingredientName,
        quantity: ing.quantity,
        unitId: ing.unitId,
        unit: ing.unit,
        factor: 1,
        main: true,
        piece: ing.piece,
    };
    if (!sub) return [main];
    const own = hasOwnAmount(sub);
    const alt: IVariantPart = {
        ingredientId: sub.ingredientId,
        name: sub.name,
        quantity: own ? sub.quantity : ing.quantity,
        unitId: own ? sub.unitId : ing.unitId,
        unit: own ? sub.unit : ing.unit,
        factor: 1,
        main: false,
        piece: sub.piece,
    };
    return sub.mix
        ? [
              { ...main, factor: 0.5 },
              { ...alt, factor: 0.5 },
          ]
        : [alt];
}

/** A scaled amount ready to show; `unit` is inflected. */
export interface IAmount {
    qty: string;
    unit: string;
}

/** The part's amount × ratio, rounded and formatted like a row (quantity.ts). */
export function partAmount(p: IVariantPart, units: IUnit[], ratio: number): IAmount {
    const unit = units.find((u) => u.id === p.unitId);
    return scaleQuantity(p.quantity, p.unit, unit, ratio * p.factor);
}

/** Approximate pieces for the part's grams ("ok. 1 mała"); null = no hint (not g / kg, no "sztuka" conversion). */
export function partPieces(p: IVariantPart, units: IUnit[], ratio: number): IPiecesHint | null {
    const unit = units.find((u) => u.id === p.unitId)?.name ?? p.unit ?? '';
    const q = parseQty(p.quantity);
    if (!q.ok || q.empty) return null;
    const lo = shownGrams(q.min * ratio * p.factor, unit);
    const hi = shownGrams(q.max * ratio * p.factor, unit);
    return lo == null || hi == null ? null : pieces(p.piece, 'page', lo, hi);
}

/** Amounts of a variant, joined for display: "0,5 sztuki"; "83 g + 0,25 sztuki"; a shared unit once: "250 + 250 g".
 *  Each segment: quantity + unit ('' when the next segment carries the shared unit). Empty quantities are dropped. */
export function variantAmount(
    ing: RecipeIngredientDto,
    sub: IRecipeSubstitute | null,
    units: IUnit[],
    ratio: number
): IAmount[] {
    const parts = variantParts(ing, sub);
    const out = parts.map((p) => partAmount(p, units, ratio));
    if (out.length === 2) {
        if (!out[0]!.qty) return out[1]!.qty ? [out[1]!] : [out[0]!];
        if (!out[1]!.qty) return [out[0]!];
        const key = (p: IVariantPart) => units.find((u) => u.id === p.unitId)?.name ?? p.unit ?? '';
        if (key(parts[0]!) === key(parts[1]!)) return [{ qty: out[0]!.qty, unit: '' }, out[1]!];
    }
    return out;
}

/** variantAmount as text: "83 g + 0,25 sztuki", "250 + 250 g". */
export const amountText = (a: IAmount[]): string =>
    a.map((x) => (x.unit ? `${x.qty} ${x.unit}`.trim() : x.qty)).join(' + ');

/** Row in the chosen variant; factor 0.5 = half the quantity (mix). */
export type EffectiveLine = RecipeIngredientDto & { factor?: number };

/** Recipe rows in the chosen variant (variantParts): the substitute instead of the main one, with its own quantity and
 *  unit when it has them; a mix = two rows at half each. */
export function effectiveLines(items: RecipeIngredientDto[], subs: SubsMap): EffectiveLine[] {
    const out: EffectiveLine[] = [];
    for (const ing of items) {
        const sub = chosenSub(ing, subs);
        if (!sub) {
            out.push(ing);
            continue;
        }
        for (const p of variantParts(ing, sub)) {
            const line: EffectiveLine = p.main
                ? { ...ing }
                : {
                      ...ing,
                      ingredientId: sub.ingredientId,
                      ingredientName: sub.name,
                      quantity: p.quantity,
                      unitId: p.unitId,
                      unit: p.unit,
                      allergens: sub.allergens,
                      ingredientType: sub.ingredientType,
                      skipShopping: sub.skipShopping,
                      gramsPerUnit: sub.gramsPerUnit,
                      piece: sub.piece,
                      linkedRecipe: null,
                      substitutes: [],
                  };
            if (sub.mix) line.factor = p.factor;
            out.push(line);
        }
    }
    return out;
}

/** Per-serving macros of the chosen variant: sum of the row shares (like services.Compute). No choice = macros from the API. */
export function variantNutrition(
    items: RecipeIngredientDto[],
    subs: SubsMap,
    base: IRecipeNutrition | null
): IRecipeNutrition | null {
    const active = activeSubs(items, subs);
    if (!active.size) return base;

    const per: Partial<Record<NutrientKey, SumRange>> = {};
    const missing: string[] = [];
    const incomplete: Partial<Record<NutrientKey, string[]>> = {};
    const strained: NonNullable<IRecipeNutrition['strained']> = [];
    const partial: NonNullable<IRecipeNutrition['partial']> = [];
    let kcalRaw = 0;
    let kcalStrained = 0;
    let contributed = false;
    for (const ing of items) {
        const sub = active.get(ing.sortOrder);
        const n = sub ? sub.nutrition : ing.nutrition;
        if (!n) continue;
        strained.push(...(n.strained ?? []));
        partial.push(...(n.partial ?? []));
        kcalRaw += n.kcalRaw ?? 0;
        kcalStrained += n.kcalStrained ?? 0;
        for (const name of n.missing) if (!missing.includes(name)) missing.push(name);
        for (const [k, names] of Object.entries(n.incomplete ?? {}) as [NutrientKey, string[]][]) {
            const list = (incomplete[k] ??= []);
            for (const name of names) if (!list.includes(name)) list.push(name);
        }
        for (const [k, v] of Object.entries(n.perPortion) as [NutrientKey, SumRange][]) {
            contributed = true;
            const s = (per[k] ??= { min: 0, max: 0 });
            s.min += v.min;
            s.max += v.max;
        }
    }
    const unreliable = isUnreliable(kcalRaw, kcalStrained);
    return contributed || unreliable
        ? {
              perPortion: per,
              missing,
              incomplete,
              strained,
              partial,
              kcalRaw,
              kcalStrained,
              unreliable,
          }
        : null;
}

/** "wieprzowina mielona zamiast wołowiny", for the sentence in the macro card. */
export function swapSummary(items: RecipeIngredientDto[], subs: SubsMap): string {
    const parts: string[] = [];
    for (const [sortOrder, sub] of activeSubs(items, subs)) {
        const ing = items.find((i) => i.sortOrder === sortOrder)!;
        parts.push(
            sub.mix
                ? `${lowerFirst(ing.ingredientName)} pół na pół z: ${lowerFirst(sub.name)}`
                : `${lowerFirst(sub.name)} zamiast: ${lowerFirst(ing.ingredientName)}`
        );
    }
    return parts.join(', ');
}

// ─── Substitutes in the shopping list URL (?zamienniki=) ───────────────────────
// Format: "<row sortOrder>:<substitute ingredientId>[m]", comma-separated, "m" = half and half,
// e.g. ?porcje=6&zamienniki=6:21,8:40m. "brak" = recipe without substitutes (the recipient sees the sender's variant
// even if they chose something themselves). A recipe without substitutes gets no parameter.

export const SUBS_NONE = 'brak';

/** Parameter value for the chosen variant; undefined = the recipe has no substitutes. */
export function subsToParam(items: RecipeIngredientDto[], subs: SubsMap): string | undefined {
    if (!items.some((i) => i.substitutes.length)) return undefined;
    const parts = [...activeSubs(items, subs)].map(
        ([sortOrder, s]) => `${sortOrder}:${s.ingredientId}${s.mix ? 'm' : ''}`
    );
    return parts.length ? parts.join(',') : SUBS_NONE;
}

/** Variant from the URL; null = no parameter or nothing usable (the device's memory stays).
 *  Rows missing from the recipe are skipped. */
export function parseSubsParam(
    raw: string | null | undefined,
    items: RecipeIngredientDto[]
): SubsMap | null {
    const s = (raw ?? '').trim();
    if (!s) return null;
    if (s === SUBS_NONE) return {};
    const out: SubsMap = {};
    for (const part of s.split(',')) {
        const m = part.trim().match(/^(\d+):(\d+)(m?)$/);
        if (!m) continue;
        const sortOrder = Number(m[1]);
        const choice = { ingredientId: Number(m[2]), mix: m[3] === 'm' };
        const ing = items.find((i) => i.sortOrder === sortOrder);
        if (ing && chosenSub(ing, { [sortOrder]: choice })) out[sortOrder] = choice;
    }
    return Object.keys(out).length ? out : null;
}
