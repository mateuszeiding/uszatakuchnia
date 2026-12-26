// Ingredient form in the admin panel: field state (text, because of comma/period), validation as in the API
// (services/ingredients.go) and conversion to the payload.

import type { IIngredientPayload } from '@/data/api/ingredients/fetch';
import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { IOwnStats, StatCode } from '@/data/dtos/ingredients/StatsDto';
import type { IOwnTraits } from '@/data/dtos/ingredients/TraitsDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { FEATURES } from '@/shared/stats/features';
import { MAX_SUMMARY } from '@/shared/utils/ingredientTree';
import { type Macros, type NutrientKey, NUTRIENTS, type Range } from '@/shared/utils/nutrition';
import type { IPiece, IPieceSize } from '@/shared/utils/pieces';

export interface IRangeInput {
    min: string;
    max: string;
}

export interface IConvRow extends IRangeInput {
    /** Row key for v-for (not sent). */
    key: number;
    unitId: number | null;
}

/** A named size of one piece ("mała" 60–100 g). */
export interface ISizeRow extends IRangeInput {
    /** Row key for v-for and drag and drop (not sent). */
    id: number;
    forms: [string, string, string];
    isDefault: boolean;
}

/** One strength for the dish stats: '' = from the parent, unknown = own "nie wiadomo". */
export interface IStatInput {
    value: string;
    unknown: boolean;
}

export interface IIngredientForm {
    name: string;
    typeCode: string;
    parentId: number | null;
    /** What sets it apart and what it's for; hidden and untouched when a published card says it. */
    summary: string;
    /** Only the ingredient's own values; what's missing comes from the parent. */
    traits: IOwnTraits;
    stats: Record<StatCode, IStatInput>;
    skipShopping: boolean;
    nutrition: Record<NutrientKey, IRangeInput>;
    conversions: IConvRow[];
    /** Edited under the "sztuka" conversion; without that row they stay hidden and untouched. */
    pieceSizes: ISizeRow[];
}

export type RowState = { err: string } | { empty: true } | { val: Range };

/** Units converted automatically or without a quantity: no conversion (like fixedGrams / NoQty in the API). */
export const convertibleUnits = (units: IUnit[]) =>
    units.filter((u) => !u.noQty && u.name !== 'g' && u.name !== 'kg');

/** '' → null; comma or period; a negative number or garbage → NaN. */
export function parseNum(s: string): number | null {
    const t = s.trim().replace(',', '.');
    if (!t) return null;
    if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
    return Number(t);
}

export function rowState(r: IRangeInput): RowState {
    const a = parseNum(r.min);
    const b = parseNum(r.max);
    if (Number.isNaN(a) || Number.isNaN(b)) return { err: 'Wpisz liczbę ≥ 0' };
    if (a == null && b != null) return { err: 'Podaj najpierw min' };
    if (a != null && b != null && b < a) return { err: 'Max nie może być mniejsze niż min' };
    if (a == null) return { empty: true };
    return { val: { min: a, max: b } };
}

const str = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','));

let rowKey = 0;
export const newConvRow = (unitId: number | null = null): IConvRow => ({
    key: ++rowKey,
    unitId,
    min: '',
    max: '',
});

// ─── Sizes of one piece ───
export const MAX_SIZE_FORM_LEN = 40;

const newSizeRow = (isDefault: boolean): ISizeRow => ({
    id: ++rowKey,
    forms: ['', '', ''],
    min: '',
    max: '',
    isDefault,
});

/** The first size added becomes the default one. */
export const addSizeRow = (rows: ISizeRow[]): ISizeRow[] => [...rows, newSizeRow(!rows.length)];

/** Without the default size, the first one on the list becomes the default. */
export function removeSizeRow(rows: ISizeRow[], id: number): ISizeRow[] {
    const left = rows.filter((r) => r.id !== id);
    if (left.length && !left.some((r) => r.isDefault)) left[0]!.isDefault = true;
    return left;
}

export function setDefaultSize(rows: ISizeRow[], id: number) {
    for (const r of rows) r.isDefault = r.id === id;
}

const hasUnit = (f: IIngredientForm, unitId: number | null) =>
    unitId != null && f.conversions.some((c) => c.unitId === unitId);

/** Weights of a size row when both are usable. */
function sizeGrams(r: IRangeInput): { min: number; max: number } | null {
    const min = parseNum(r.min);
    const max = parseNum(r.max);
    return min && max && max >= min ? { min, max } : null;
}

const toPieceSize = (r: ISizeRow, g: { min: number; max: number }): IPieceSize => ({
    forms: r.forms.map((x) => x.trim()) as IPieceSize['forms'],
    gramsMin: g.min,
    gramsMax: g.max,
    isDefault: r.isDefault,
});

/** The "sztuka" row and the finished sizes as the page would get them (live preview); null = the row isn't usable. */
export function pieceFromForm(conv: IRangeInput, sizes: ISizeRow[]): IPiece | null {
    const st = rowState(conv);
    if (!('val' in st)) return null;
    return {
        gramsMin: st.val.min,
        gramsMax: st.val.max ?? st.val.min,
        sizes: sizes.flatMap((r) => {
            const g = sizeGrams(r);
            return g && r.forms.every((x) => x.trim()) ? [toPieceSize(r, g)] : [];
        }),
    };
}

function validateSizes(rows: ISizeRow[], errs: Record<string, string>) {
    const names = new Set<string>();
    rows.forEach((r, i) => {
        const f = `pieceSizes[${i}]`;
        r.forms.forEach((form, k) => {
            if (!form.trim()) errs[`${f}.forms[${k}]`] = 'Podaj wszystkie trzy formy nazwy';
        });
        const name = r.forms[0].trim().toLowerCase();
        if (name && names.has(name)) errs[`${f}.forms[0]`] = 'Taki rozmiar już jest';
        names.add(name);
        const min = parseNum(r.min);
        const max = parseNum(r.max);
        if (!min) errs[`${f}.gramsMin`] = 'Podaj wagę większą od 0';
        if (!max) errs[`${f}.gramsMax`] = 'Podaj wagę większą od 0';
        else if (min && max < min) errs[`${f}.gramsMax`] = '„Do” nie może być mniejsze niż „od”';
    });
}

export function formFromIngredient(ing?: IngredientDto): IIngredientForm {
    const nutrition = Object.fromEntries(
        NUTRIENTS.map(({ key }) => {
            const r = ing?.nutrition[key];
            return [key, { min: str(r?.min), max: str(r?.max) }];
        })
    ) as Record<NutrientKey, IRangeInput>;
    return {
        name: ing?.name ?? '',
        typeCode: ing?.type.code ?? '',
        parentId: ing?.parentId ?? null,
        summary: ing?.summary ?? '',
        traits: {
            ...ing?.ownTraits,
            allergens: { ...ing?.ownTraits?.allergens },
        },
        stats: Object.fromEntries(
            FEATURES.map(({ code }) => {
                const v = ing?.ownStats?.[code];
                return [code, { value: str(v), unknown: v === null }];
            })
        ) as IIngredientForm['stats'],
        skipShopping: ing?.skipShopping ?? false,
        nutrition,
        conversions: (ing?.conversions ?? [])
            .filter((c) => !c.inherited)
            .map((c) => ({ ...newConvRow(c.unitId), min: str(c.gramsMin), max: str(c.gramsMax) })),
        pieceSizes: (ing?.pieceSizes ?? []).map((s) => ({
            ...newSizeRow(s.isDefault),
            forms: [...s.forms],
            min: str(s.gramsMin),
            max: str(s.gramsMax),
        })),
    };
}

/** Form errors: keys `name`, `typeCode`, `nutrition.<key>`, `stats.<code>`, `conversions[<i>]`, `pieceSizes[<i>].forms[<k>]` /
 *  `.gramsMin` / `.gramsMax`. pieceUnitId = the "sztuka" unit. */
export function validateForm(
    f: IIngredientForm,
    pieceUnitId: number | null
): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!f.name.trim()) errs.name = 'Podaj nazwę';
    if (!f.typeCode) errs.typeCode = 'Wybierz typ';
    if ([...f.summary.trim()].length > MAX_SUMMARY)
        errs.summary = `Opis może mieć najwyżej ${MAX_SUMMARY} znaków`;
    for (const { key } of NUTRIENTS) {
        const st = rowState(f.nutrition[key]);
        if ('err' in st) errs[`nutrition.${key}`] = st.err;
    }
    for (const { code } of FEATURES)
        if (Number.isNaN(parseNum(f.stats[code].value))) errs[`stats.${code}`] = 'Wpisz liczbę ≥ 0';
    const seen = new Set<number>();
    f.conversions.forEach((c, i) => {
        const st = rowState(c);
        if (c.unitId == null) errs[`conversions[${i}]`] = 'Wybierz jednostkę';
        else if (seen.has(c.unitId)) errs[`conversions[${i}]`] = 'Ta jednostka ma już przelicznik';
        else if ('err' in st) errs[`conversions[${i}]`] = st.err;
        else if ('empty' in st) errs[`conversions[${i}]`] = 'Uzupełnij min';
        if (c.unitId != null) seen.add(c.unitId);
    });
    if (hasUnit(f, pieceUnitId)) validateSizes(f.pieceSizes, errs);
    return errs;
}

/** API errors (422) → the same keys as validateForm (`nutrition.kcal.max` → `nutrition.kcal`;
 *  piece sizes have a field per input, so they keep the full key). */
export function mapServerErrors(
    fields: { field: string; message: string }[]
): Record<string, string> {
    const out: Record<string, string> = {};
    for (const { field, message } of fields) {
        const key = field.startsWith('pieceSizes')
            ? field
            : field.replace(/\.(min|max|gramsMin|gramsMax|unitId)$/, '');
        out[key] ??= message;
    }
    return out;
}

const ownStats = (f: IIngredientForm): IOwnStats =>
    Object.fromEntries(
        FEATURES.flatMap(({ code }) => {
            const v = parseNum(f.stats[code].value);
            return f.stats[code].unknown || v != null ? [[code, v]] : [];
        })
    );

/** What the nearest ancestor says (null = "nie wiadomo") and which one it is; null = nobody says anything. */
export function inheritedStat(above: { name: string; ownStats: IOwnStats }[], code: StatCode) {
    const from = above.find((n) => n.ownStats[code] !== undefined);
    return from ? { value: from.ownStats[code]!, from: from.name } : null;
}

/** withSummary: false = the ingredient's card says it, so the stored text is left alone. */
export function toPayload(
    f: IIngredientForm,
    pieceUnitId: number | null,
    withSummary = true
): IIngredientPayload {
    const nutrition: Macros = {};
    for (const { key } of NUTRIENTS) {
        const st = rowState(f.nutrition[key]);
        if ('val' in st) nutrition[key] = st.val;
    }
    return {
        name: f.name.trim(),
        typeCode: f.typeCode,
        traits: f.traits,
        stats: ownStats(f),
        parentId: f.parentId,
        ...(withSummary ? { summary: f.summary.trim() || null } : {}),
        skipShopping: f.skipShopping,
        nutrition,
        conversions: f.conversions.flatMap((c) => {
            const st = rowState(c);
            return c.unitId != null && 'val' in st
                ? [{ unitId: c.unitId, gramsMin: st.val.min, gramsMax: st.val.max }]
                : [];
        }),
        // sizes left in the database without a "sztuka" row aren't on screen: leave them alone
        ...(hasUnit(f, pieceUnitId) || !f.pieceSizes.length
            ? {
                  pieceSizes: f.pieceSizes.flatMap((r) => {
                      const g = sizeGrams(r);
                      return g ? [toPieceSize(r, g)] : [];
                  }),
              }
            : {}),
    };
}

/** Id of the ingredient and all its descendants: none of them can become its parent. */
export function selfAndDescendants(id: number, all: IngredientDto[]): Set<number> {
    const out = new Set([id]);
    let grew = true;
    while (grew) {
        grew = false;
        for (const i of all) {
            if (i.parentId != null && out.has(i.parentId) && !out.has(i.id)) {
                out.add(i.id);
                grew = true;
            }
        }
    }
    return out;
}

/** Range from sub-ingredients (lowest min, highest max), like ResolveMacros in the API; null = no children. */
export function inheritedFromChildren(children: IngredientDto[]): Macros | null {
    if (!children.length) return null;
    const out: Macros = {};
    for (const { key } of NUTRIENTS) {
        const vals = children.map((c) => c.resolvedNutrition[key]).filter((v): v is Range => !!v);
        if (!vals.length) continue;
        const min = Math.min(...vals.map((v) => v.min));
        const max = Math.max(...vals.map((v) => v.max ?? v.min));
        out[key] = { min, max: max > min ? max : null };
    }
    return out;
}
