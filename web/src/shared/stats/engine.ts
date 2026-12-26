// "Statystyki dania": approximate traits of a dish, 0–10, and what a swap does to them. The only place that counts
// them; no state. Strength × grams, summed over the ingredients, divided by the weight of the dish.
// Raw weight: we don't know how much evaporates. The number of servings doesn't matter, everything scales together.

import { FEATURES, type IStatFeature } from './features';

import type { IStats } from '@/data/dtos/ingredients/StatsDto';
import type {
    IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import { parseQty } from '@/shared/utils/quantity';
import { activeSubs, lowerFirst, type SubsMap, variantParts } from '@/shared/utils/substitutes';

export const MAX_DEGREE = 10;
/** "dużo" from this many degrees. */
const MUCH = 4;
/** Assumed weight of an ingredient without a quantity when it's swapped: only the direction comes from it. */
const TASTE_GRAMS = 40;
/** With more of the dish's weight unknown there are no stats at all. */
const MAX_UNKNOWN = 0.25;
/** Degrees left that nobody notices: the trait is gone. */
const GONE = 0.1;

export interface IStatChange {
    /** Rounded difference in degrees, never 0; can be more than the scale shows. */
    by: number;
    /** The dish has none of it any more. */
    gone: boolean;
    /** Only the direction is known (an ingredient "do smaku" was swapped), so the scale stays. */
    directionOnly: boolean;
}

export interface IDishStat {
    feature: IStatFeature;
    /** Degrees on the scale, 0–10, whole. */
    base: number;
    now: number;
    /** Something without a quantity adds more of it. */
    taste: boolean;
    change: IStatChange | null;
}

export interface IDishStats {
    /** Traits with something to show, in the fixed order. */
    stats: IDishStat[];
    /** Names of the ingredients that aren't counted. */
    skipped: string[];
}

/** An ingredient in the dish. grams: null = has a quantity we can't weigh, 'taste' = no quantity. */
interface IPart {
    stats: IStats;
    grams: number | null | 'taste';
}

const known = (s: IStats) => FEATURES.every((f) => s[f.code] != null);

function partsOf(ing: RecipeIngredientDto, sub: IRecipeSubstitute | null): IPart[] {
    if (!ing.eatenPct) return [];
    return variantParts(ing, sub).map((p) => {
        const stats = (p.main ? ing.stats : sub!.stats) ?? {};
        const q = parseQty(p.quantity);
        if (q.ok && q.empty) return { stats, grams: 'taste' };
        const g = p.main ? ing.gramsPerUnit : sub!.gramsPerUnit;
        if (!q.ok || !g) return { stats, grams: null };
        const grams = ((q.min + q.max) / 2) * ((g.min + g.max) / 2);
        return { stats, grams: grams * (ing.eatenPct / 100) * p.factor };
    });
}

/** Sums of strength × grams, and the grams. */
class Mix {
    grams = 0;
    private sums: IStats = {};

    add(stats: IStats, grams: number): this {
        this.grams += grams;
        for (const { code } of FEATURES)
            this.sums[code] = (this.sums[code] ?? 0) + (stats[code] ?? 0) * grams;
        return this;
    }

    plus(m: Mix): Mix {
        const out = this.copy();
        out.grams += m.grams;
        for (const { code } of FEATURES)
            out.sums[code] = (out.sums[code] ?? 0) + (m.sums[code] ?? 0);
        return out;
    }

    copy(): Mix {
        const m = new Mix();
        m.grams = this.grams;
        m.sums = { ...this.sums };
        return m;
    }

    degree(f: IStatFeature): number {
        return this.grams > 0 ? f.degree((this.sums[f.code] ?? 0) / this.grams) : 0;
    }
}

/** Would a handful of it be noticed? Leaves out what can't be weighed but hardly matters (a bunch of basil). */
function matters(stats: IStats, dish: Mix): boolean {
    const more = dish.copy().add(stats, TASTE_GRAMS);
    return FEATURES.some((f) => Math.abs(more.degree(f) - dish.degree(f)) >= f.threshold);
}

const countable = (parts: IPart[]) => parts.every((p) => known(p.stats) && p.grams !== null);

interface IDish {
    items: RecipeIngredientDto[];
    mix: Mix;
    skipped: Set<RecipeIngredientDto>;
}

/** The recipe as written; null = too little is known. */
function dishOf(items: RecipeIngredientDto[]): IDish | null {
    const mix = new Mix();
    const skipped = new Set<RecipeIngredientDto>();
    let unknown = 0;
    let food = 0; // without water and salt: they weigh or matter a lot, but say nothing about how much we know
    for (const ing of items) {
        for (const { stats, grams } of partsOf(ing, null)) {
            if (!known(stats)) skipped.add(ing);
            if (typeof grams !== 'number') continue;
            if (!known(stats)) {
                unknown += grams;
                food += grams;
                continue;
            }
            mix.add(stats, grams);
            const water = FEATURES.every((f) => !stats[f.code]);
            if (!water && stats.salt! < 90) food += grams;
        }
    }
    if (!mix.grams || unknown > food * MAX_UNKNOWN) return null;
    for (const ing of items)
        for (const p of partsOf(ing, null))
            if (p.grams === null && known(p.stats) && matters(p.stats, mix)) skipped.add(ing);
    return { items, mix, skipped };
}

/** The swap can be compared with the recipe: both sides are known and weighed. */
const comparable = (ing: RecipeIngredientDto, sub: IRecipeSubstitute) =>
    countable(partsOf(ing, null)) && countable(partsOf(ing, sub));

/** Nothing to say about it either: neither side can be weighed, and neither would be noticed. */
const negligible = (ing: RecipeIngredientDto, sub: IRecipeSubstitute, dish: IDish) =>
    [...partsOf(ing, null), ...partsOf(ing, sub)].every(
        (p) => known(p.stats) && !matters(p.stats, dish.mix)
    );

function change(f: IStatFeature, from: Mix, to: Mix, directionOnly: boolean): IStatChange | null {
    const left = to.degree(f);
    const d = left - from.degree(f);
    // a hair under the threshold only because of how the computer adds
    if (Math.abs(d) + 1e-9 < f.threshold) return null;
    const by = Math.sign(d) * Math.max(1, Math.round(Math.abs(d)));
    return { by, gone: !directionOnly && d < 0 && left <= GONE, directionOnly };
}

const clamp = (v: number) => Math.max(0, Math.min(MAX_DEGREE, v));

/** Every trait of the dish after the swaps, also those with nothing to show. */
function statsOf(dish: IDish, swaps: Map<RecipeIngredientDto, IRecipeSubstitute>): IDishStat[] {
    const now = new Mix(); // what has a quantity
    const tasteFrom = new Mix(); // swapped ingredients without one, before and after
    const tasteTo = new Mix();
    const tasted: IStats[] = [];
    for (const ing of dish.items) {
        const sub = swaps.get(ing) ?? null;
        const before = partsOf(ing, null);
        const after = partsOf(ing, sub);
        if (sub && [...before, ...after].some((p) => p.grams === 'taste')) {
            for (const p of before) tasteFrom.add(p.stats, TASTE_GRAMS);
            for (const p of after) tasteTo.add(p.stats, TASTE_GRAMS / after.length);
        }
        for (const p of after) {
            if (!known(p.stats)) continue;
            if (p.grams === 'taste') tasted.push(p.stats);
            else if (p.grams !== null) now.add(p.stats, p.grams);
        }
    }
    return FEATURES.map((feature) => {
        const counted = change(feature, dish.mix, now, false);
        const base = Math.round(dish.mix.degree(feature));
        return {
            feature,
            base: clamp(base),
            now: clamp(base + (counted?.by ?? 0)),
            taste:
                feature.tasteFrom != null &&
                tasted.some((s) => s[feature.code]! >= feature.tasteFrom!),
            change:
                counted ??
                (tasteTo.grams
                    ? change(feature, dish.mix.plus(tasteFrom), now.plus(tasteTo), true)
                    : null),
        };
    });
}

/** Stats of the recipe with the chosen substitutes; null = nothing to show. */
export function dishStats(items: RecipeIngredientDto[], subs: SubsMap): IDishStats | null {
    const dish = dishOf(items);
    if (!dish) return null;
    const chosen = activeSubs(items, subs);
    const swaps = new Map<RecipeIngredientDto, IRecipeSubstitute>();
    const skipped: string[] = [];
    for (const ing of items) {
        const sub = chosen.get(ing.sortOrder) ?? null;
        if (sub && comparable(ing, sub)) swaps.set(ing, sub);
        // the rest of the dish stays as in the recipe
        else if (sub ? !negligible(ing, sub, dish) : dish.skipped.has(ing))
            skipped.push(sub ? sub.name : ing.ingredientName);
    }
    // a direction alone needs a scale to stand by: "none, more of it" says nothing (the chooser still says it)
    const stats = statsOf(dish, swaps).filter(
        (s) => s.base || s.now || s.taste || (s.change && !s.change.directionOnly)
    );
    return stats.length ? { stats, skipped: [...new Set(skipped)] } : null;
}

export interface ISwapEffects {
    changes: { feature: IStatFeature; change: IStatChange }[];
    /** We can't tell what the swap does. */
    unknown: boolean;
}

/** What this one swap does to the recipe as written; null = nothing to say. */
export function swapEffects(
    items: RecipeIngredientDto[],
    ing: RecipeIngredientDto,
    sub: IRecipeSubstitute | null
): ISwapEffects | null {
    if (!sub || !ing.eatenPct) return null;
    const dish = dishOf(items);
    if (!dish) return null;
    if (!comparable(ing, sub))
        return negligible(ing, sub, dish) ? null : { changes: [], unknown: true };
    const changes = statsOf(dish, new Map([[ing, sub]])).flatMap((s) =>
        s.change ? [{ feature: s.feature, change: s.change }] : []
    );
    return changes.length ? { changes, unknown: false } : null;
}

// ─── Words ─────────────────────────────────────────────────────────────────────

/** "ostrzej", "dużo mniej słone", "bez dymu" */
export function changeWord(f: IStatFeature, c: IStatChange): string {
    if (c.gone && f.none) return f.none;
    return (Math.abs(c.by) >= MUCH ? 'dużo ' : '') + (c.by > 0 ? f.up : f.down);
}

export const levelWord = (f: IStatFeature, v: number): string =>
    f.levels[v <= 0 ? 0 : v <= 3 ? 1 : v <= 6 ? 2 : v < MAX_DEGREE ? 3 : 4];

/** For the screen reader: "Ostrość: mocna. Dużo ostrzej niż w przepisie (tam: lekka)." */
export function statSentence({ feature: f, base, now, taste, change: c }: IDishStat): string {
    const level = taste && !now ? 'do smaku' : levelWord(f, now) + (taste ? ', plus do smaku' : '');
    if (!c) return `${f.name}: ${level}.`;
    const word = changeWord(f, c);
    const than =
        c.gone && f.none
            ? ` (w przepisie: ${levelWord(f, base)})`
            : ` niż w przepisie${base !== now ? ` (tam: ${levelWord(f, base)})` : ''}`;
    return `${f.name}: ${level}. ${word.charAt(0).toUpperCase()}${word.slice(1)}${than}.`;
}

/** For the screen reader after a swap: only the traits that look different now; '' = none. */
export function statsChangeText(before: IDishStats | null, after: IDishStats | null): string {
    const sentence = (d: IDishStats | null, f: IStatFeature) => {
        const s = d?.stats.find((x) => x.feature === f);
        return s ? statSentence(s) : `${f.name}: ${f.levels[0]}.`;
    };
    const out = FEATURES.map((f) => [sentence(before, f), sentence(after, f)])
        .filter(([a, b]) => a !== b)
        .map(([, b]) => b!);
    const skipped = after?.skipped.filter((n) => !before?.skipped.includes(n)) ?? [];
    if (skipped.length) out.push(`Nie policzone: ${skipped.map(lowerFirst).join(', ')}.`);
    return out.join(' ');
}

/** With more than max + 1 traits only the changed and the strongest ones, still in the fixed order. */
export function topStats(stats: IDishStat[], max: number): IDishStat[] {
    if (stats.length <= max + 1) return stats;
    const weight = (s: IDishStat) => (s.change ? 100 : 0) + Math.max(s.base, s.now);
    const top = new Set([...stats].sort((a, b) => weight(b) - weight(a)).slice(0, max));
    return stats.filter((s) => top.has(s));
}
