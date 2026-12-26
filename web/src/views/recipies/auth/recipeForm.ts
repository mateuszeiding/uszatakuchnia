// A draft needs only a name; publishing needs everything (name, ingredient, step, required axes, difficulty, servings, time).

import { type IMiseRow, miseError, misePayload, miseRows } from './miseForm';
import {
    type IPortionForm,
    newPortion,
    portionError,
    portionFromRecipe,
    portionToRequest,
} from './portionForm';
import { type IStepTime, stepTimeError, stepTimeFields, stepTimeOf } from './stepTimeForm';

import type { IUpsertRecipeRequest, RecipeDto, RecipeStatus } from '@/data/dtos/recipe/RecipeDto';
import type { ILinkedRecipe, SubRating } from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IDictionaries, IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { fmtLitres, parseLitres } from '@/shared/utils/capacity';
import { cautionRows, cautionTexts, type ICautionRow } from '@/shared/utils/cautions';
import { parseQty } from '@/shared/utils/quantity';
import {
    type ISourceRow,
    sourceRows,
    sourcesPayload,
    validateSources,
} from '@/shared/utils/sources';
import { type ITerm, stepRefs, termPlainText, termRefs } from '@/shared/utils/stepRefs';
import { defaultTimeUnit, fromMinutes, type TimeUnit, toMinutes } from '@/shared/utils/time';

let seq = 0;
export const uid = () => ++seq;

const KEY_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** Random ingredient row key; steps refer to the row by it ({{ing:<key>}}), so it never changes after creation. */
export function newRowKey(): string {
    const b = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(b, (x) => KEY_ALPHABET[x % KEY_ALPHABET.length]).join('');
}

/** Longest step hint (as in the API). */
export const MAX_HINT_LEN = 300;
/** services.MaxPortionWeightG */
export const MAX_PORTION_WEIGHT_G = 20000;

export const PREP_LEADS = ['30 min', '1 h', '2 h', '4 h', '12 h', 'dzień wcześniej'];

export interface IIngItem {
    id: number;
    /** Stable row key (see newRowKey). */
    key: string;
    ingredientId: number;
    /** Text in the autosuggest field; ingredientId > 0 only after picking from the database. */
    name: string;
    qty: string;
    unitId: number | null;
    note: string;
    optional: boolean;
    /** How much of it we eat, in %: 100 all, 0 strained, 1–99 a part (macros and the weight hint only). */
    eatenPct: number;
    linked: ILinkedRef | null;
    /** Substitutes ("zamiast" or "pół na pół") in the order added. */
    substitutes: ISubItem[];
}

export interface ISubItem {
    ingredientId: number;
    name: string;
    mix: boolean;
    /** Own amount for the whole recipe (full, also with mix): quantity text + unit, always together.
     *  '' / null = like the main ingredient. */
    qty: string;
    unitId: number | null;
    /** null = not rated yet: the reader sees no label. */
    rating: SubRating | null;
}

/** The substitute has its own amount (the editor only commits both fields together). */
export const subHasOwn = (s: ISubItem) => !!s.qty.trim() && s.unitId != null;

/** Error of an own amount being edited; null = fine (both empty is fine too: "jak oryginał"). */
export function subAmountError(qty: string, unitId: number | null, units: IUnit[]): string | null {
    const q = qty.trim();
    if (!q && unitId == null) return null;
    if (!q || unitId == null) return 'Podaj ilość i jednostkę albo wybierz „Jak oryginał”.';
    const p = parseQty(q);
    if (!p.ok || p.empty) return 'Nieznany format. Wpisz np. 2, 1,5, 1/4 albo 2–3.';
    if (units.find((u) => u.id === unitId)?.noQty) return 'Ta jednostka nie przyjmuje ilości.';
    return null;
}

export type ILinkedRef = Pick<ILinkedRecipe, 'id' | 'title' | 'status'>;

export interface IStepItem extends IStepTime {
    id: number;
    text: string;
    prep: boolean;
    prepLead: string;
    optional: boolean;
    /** Hints below the step text; empty ones are skipped on save. */
    hints: string[];
}

export interface IEquipItem {
    id: number;
    /** 0 = not picked from the dictionary yet (row skipped on save). */
    equipmentId: number;
    name: string;
    spec: string;
    optional: boolean;
    /** Litres for the base portion as typed ("1,5"); '' = none. */
    capacity: string;
}

export interface IGroup<T> {
    id: number;
    label: string;
    items: T[];
}

export interface IRecipeForm {
    name: string;
    tagline: string;
    tip: string;
    photoUrl: string | null;
    taxonomy: Record<string, number[]>;
    difficulty: number | null;
    /** "od" / "do" time as text in the timeUnit unit (e.g. "2,5" h). */
    time: string;
    timeMax: string;
    timeUnit: TimeUnit;
    servings: string;
    /** "Czym jest porcja": mode + the fields of every mode (portionForm.ts). */
    portion: IPortionForm;
    /** Cooked weight in grams as typed; '' = not given. */
    portionWeight: string;
    ingGroups: IGroup<IIngItem>[];
    stepGroups: IGroup<IStepItem>[];
    /** "Mise en place": what to prepare and when; blank rows are skipped on save. */
    mise: IMiseRow[];
    equipment: IEquipItem[];
    /** "Don't mess this up" notes; empty rows are skipped on save. */
    cautions: ICautionRow[];
    /** Sources; blank rows are skipped on save. */
    sources: ISourceRow[];
}

export const blankIng = (): IIngItem => ({
    id: uid(),
    key: newRowKey(),
    ingredientId: 0,
    name: '',
    qty: '',
    unitId: null,
    note: '',
    optional: false,
    eatenPct: 100,
    linked: null,
    substitutes: [],
});

export const blankEquip = (): IEquipItem => ({
    id: uid(),
    equipmentId: 0,
    name: '',
    spec: '',
    optional: false,
    capacity: '',
});

export const blankStep = (): IStepItem => ({
    id: uid(),
    text: '',
    prep: false,
    prepLead: '',
    optional: false,
    hints: [],
    timeFrom: '',
    timeTo: '',
    moment: false,
});

export const newForm = (): IRecipeForm => ({
    name: '',
    tagline: '',
    tip: '',
    photoUrl: null,
    taxonomy: {},
    difficulty: null,
    time: '',
    timeMax: '',
    timeUnit: 'min',
    servings: '4',
    portion: newPortion(),
    portionWeight: '',
    ingGroups: [{ id: uid(), label: '', items: [blankIng()] }],
    stepGroups: [{ id: uid(), label: '', items: [blankStep()] }],
    mise: [],
    equipment: [],
    cautions: [],
    sources: [],
});

/** Groups consecutive items with the same section (API order preserved). */
function groupBy<T, R>(
    items: T[],
    section: (x: T) => string | null,
    map: (x: T) => R
): IGroup<R>[] {
    const out: IGroup<R>[] = [];
    for (const it of items) {
        const label = section(it) ?? '';
        const last = out[out.length - 1];
        if (last && last.label === label) last.items.push(map(it));
        else out.push({ id: uid(), label, items: [map(it)] });
    }
    return out;
}

/** Time from the API (minutes) → form fields; when editing, < 60 min in minutes, otherwise hours. */
function timeFields(min: number, max: number | null) {
    const timeUnit = defaultTimeUnit(min);
    return {
        time: fromMinutes(min, timeUnit),
        timeMax: max ? fromMinutes(max, timeUnit) : '',
        timeUnit,
    };
}

export function fromRecipe(r: RecipeDto): IRecipeForm {
    const taxonomy: Record<string, number[]> = {};
    for (const [axis, values] of Object.entries(r.taxonomy)) {
        taxonomy[axis] = (values ?? []).map((v) => v.id);
    }
    const ingGroups = groupBy(
        r.ingredients,
        (i) => i.section,
        (i): IIngItem => ({
            id: uid(),
            key: i.key || newRowKey(),
            ingredientId: i.ingredientId,
            name: i.ingredientName,
            qty: i.quantity ?? '',
            unitId: i.unitId,
            note: i.note ?? '',
            optional: i.optional,
            eatenPct: i.eatenPct ?? 100,
            linked: i.linkedRecipe
                ? {
                      id: i.linkedRecipe.id,
                      title: i.linkedRecipe.title,
                      status: i.linkedRecipe.status,
                  }
                : null,
            substitutes: i.substitutes.map((s) => ({
                ingredientId: s.ingredientId,
                name: s.name,
                mix: s.mix,
                qty: s.quantity != null && s.unitId != null ? s.quantity : '',
                unitId: s.quantity != null && s.unitId != null ? s.unitId : null,
                rating: s.rating,
            })),
        })
    );
    const stepGroups = groupBy(
        r.steps,
        (s) => s.section,
        (s): IStepItem => ({
            id: uid(),
            text: s.text,
            prep: s.prep,
            prepLead: s.prepLead ?? '',
            optional: s.optional ?? false,
            hints: [...(s.hints ?? [])],
            ...stepTimeFields(s.timeMin, s.timeMax),
        })
    );
    return {
        name: r.name,
        tagline: r.tagline ?? '',
        tip: r.tip ?? '',
        photoUrl: r.photoPath,
        taxonomy,
        difficulty: r.difficulty,
        ...timeFields(r.timeMin, r.timeMax),
        servings: r.servings ? String(r.servings) : '',
        portion: portionFromRecipe(r),
        portionWeight: r.portionWeightG ? String(r.portionWeightG) : '',
        ingGroups: ingGroups.length ? ingGroups : newForm().ingGroups,
        stepGroups: stepGroups.length ? stepGroups : newForm().stepGroups,
        mise: miseRows(
            r.mise,
            stepGroups.flatMap((g) => g.items.map((s) => s.id))
        ),
        equipment: r.equipment.map((e) => ({
            id: uid(),
            equipmentId: e.equipmentId,
            name: e.name,
            spec: e.spec ?? '',
            optional: e.optional,
            capacity: e.capacityL ? fmtLitres(e.capacityL) : '',
        })),
        cautions: cautionRows(r.cautions),
        sources: sourceRows(r.sources),
    };
}

const toInt = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
};
const orNull = (s: string) => s.trim() || null;

/** Litres for the request: a valid number or null (validate() blocks saving a typo). */
const capacityOf = (raw: string) => {
    const v = parseLitres(raw);
    return v != null && Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
};

export function toRequest(f: IRecipeForm, status: RecipeStatus): IUpsertRecipeRequest {
    let stepNo = 0;
    let sortOrder = 0;
    return {
        name: f.name.trim(),
        tagline: orNull(f.tagline),
        tip: orNull(f.tip),
        cautions: cautionTexts(f.cautions),
        servings: toInt(f.servings) ?? 0,
        portion: portionToRequest(f.portion),
        // a typo ("35a") must not save as 35: anything but whole grams goes as "no weight"
        portionWeightG: /^\d+$/.test(f.portionWeight.trim()) ? toInt(f.portionWeight) : null,
        timeMin: toMinutes(f.time, f.timeUnit),
        timeMax: f.timeMax.trim() ? toMinutes(f.timeMax, f.timeUnit) || null : null,
        difficulty: f.difficulty,
        photoUrl: f.photoUrl ?? '',
        status,
        taxonomyValueIds: Object.values(f.taxonomy).flat(),
        steps: f.stepGroups.flatMap((g) =>
            g.items
                .filter((s) => s.text.trim())
                .map((s) => ({
                    stepNo: ++stepNo,
                    section: orNull(g.label),
                    text: s.text.trim(),
                    prep: s.prep,
                    prepLead: s.prep ? orNull(s.prepLead) : null,
                    optional: s.optional,
                    hints: s.hints.map((h) => h.trim()).filter(Boolean),
                    ...stepTimeOf(s),
                }))
        ),
        mise: misePayload(f),
        ingredients: f.ingGroups.flatMap((g) =>
            g.items
                .filter((i) => i.ingredientId > 0)
                .map((i) => ({
                    sortOrder: ++sortOrder,
                    key: i.key,
                    section: orNull(g.label),
                    ingredientId: i.ingredientId,
                    quantity: orNull(i.qty),
                    unitId: i.unitId,
                    note: orNull(i.note),
                    optional: i.optional,
                    eatenPct: i.eatenPct,
                    linkedRecipeId: i.linked?.id ?? null,
                    // a substitute equal to the main ingredient (the row's ingredient was changed): skipped
                    substitutes: i.substitutes
                        .filter((s) => s.ingredientId !== i.ingredientId)
                        .map((s) => ({
                            ingredientId: s.ingredientId,
                            mix: s.mix,
                            quantity: subHasOwn(s) ? s.qty.trim() : null,
                            unitId: subHasOwn(s) ? s.unitId : null,
                            rating: s.rating,
                        })),
                }))
        ),
        // an empty row / not picked from the dictionary: skipped
        equipment: f.equipment
            .filter((e) => e.equipmentId > 0)
            .map((e) => ({
                equipmentId: e.equipmentId,
                spec: orNull(e.spec),
                optional: e.optional,
                capacityL: capacityOf(e.capacity),
            })),
        sources: sourcesPayload(f.sources),
    };
}

/** Moves the old recipe hint (tip) to the end of the step's hints and clears tip. Saved to the database only on "Zapisz". */
export function moveTipToStep(f: IRecipeForm, stepId: number): void {
    const tip = f.tip.trim();
    const step = f.stepGroups.flatMap((g) => g.items).find((s) => s.id === stepId);
    if (!tip || !step) return;
    step.hints.push(...splitHint(tip));
    f.tip = '';
}

/** Splits text longer than MAX_HINT_LEN at sentence ends (. ! ? …) into chunks ≤ MAX_HINT_LEN.
 *  A sentence longer than the limit stays whole; validation will flag it at the step. */
function splitHint(text: string): string[] {
    const len = (s: string) => [...s].length;
    if (len(text) <= MAX_HINT_LEN) return [text];
    const sentences = text.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g)?.map((s) => s.trim()) ?? [text];
    const out: string[] = [];
    for (const s of sentences.filter(Boolean)) {
        const last = out[out.length - 1];
        if (last && len(`${last} ${s}`) <= MAX_HINT_LEN) out[out.length - 1] = `${last} ${s}`;
        else out.push(s);
    }
    return out;
}

export type FormErrors = Partial<
    Record<
        | 'name'
        | 'ingredients'
        | 'steps'
        | 'mise'
        | 'difficulty'
        | 'time'
        | 'servings'
        | 'portion'
        | 'portionWeight'
        | 'equipment'
        | 'sources'
        | `taxonomy.${string}`,
        string
    >
>;

export interface IValidation {
    /** Errors required for publishing. */
    errors: FormErrors;
    /** Ingredient and equipment rows with errors (row id → message). */
    rows: Record<number, string>;
    /** Source field errors (`sources[i].name` / `.url` / `.note`); data errors, they block a draft too. */
    sources: Record<string, string>;
    /** errors.mise blocks a draft too (a text over the API limit). */
    miseBlocksDraft: boolean;
    /** errors.steps is about a step time: the API wouldn't take even a draft. */
    stepsBlockDraft: boolean;
}

/** Empty, or a positive number of litres that fits the column (up to 9999,99). */
const capacityOk = (raw: string) => {
    const v = parseLitres(raw);
    return v == null || (Number.isFinite(v) && v >= 0.005 && v <= 9999.99);
};

/** terms: the glossary; undefined while it loads (then marks aren't checked). */
export function validate(
    f: IRecipeForm,
    dicts: IDictionaries | undefined,
    terms?: ITerm[]
): IValidation {
    const errors: FormErrors = {};
    const rows: Record<number, string> = {};
    const unitById = new Map<number, IUnit>((dicts?.units ?? []).map((u) => [u.id, u]));

    if (!f.name.trim()) errors.name = 'Podaj nazwę przepisu.';

    for (const axis of dicts?.axes ?? []) {
        if (axis.required && !(f.taxonomy[axis.code] ?? []).length) {
            errors[`taxonomy.${axis.code}`] =
                `Wybierz co najmniej jedną wartość: ${axis.label.toLowerCase()}.`;
        }
    }
    if (!f.difficulty) errors.difficulty = 'Wybierz trudność.';
    // servings count: in the side card for servings recipes, as "W przepisie: n ×" for pieces; a form needs none
    if (f.portion.mode === 'servings' && !toInt(f.servings))
        errors.servings = 'Podaj liczbę porcji.';
    const portionErr = portionError(f.portion, !!toInt(f.servings));
    if (portionErr) errors.portion = portionErr;
    const w = f.portionWeight.trim();
    if (w && !(/^\d+$/.test(w) && Number(w) >= 1 && Number(w) <= MAX_PORTION_WEIGHT_G))
        errors.portionWeight = 'Podaj wagę w pełnych gramach, od 1 do 20 000.';
    const tMin = toMinutes(f.time, f.timeUnit);
    const tMax = f.timeMax.trim() ? toMinutes(f.timeMax, f.timeUnit) : null;
    if (!tMin) errors.time = 'Podaj czas (np. 40 albo 2,5).';
    else if (tMax !== null && tMax < tMin)
        errors.time = 'Górna granica musi być większa od dolnej.';

    const items = f.ingGroups.flatMap((g) => g.items);
    for (const it of items) {
        const filled = it.name.trim() || it.qty.trim();
        if (!filled) continue;
        if (!it.ingredientId) rows[it.id] = 'Wybierz składnik z listy albo dodaj go do bazy.';
        else if (!unitById.get(it.unitId ?? -1)?.noQty && !parseQty(it.qty).ok)
            rows[it.id] = 'Nieznany format. Wpisz np. 2, 1,5, 1/4 albo 2–3.';
        else {
            const bad = it.substitutes.find((s) =>
                subAmountError(s.qty, s.unitId, dicts?.units ?? [])
            );
            if (bad)
                rows[it.id] =
                    `Zamiennik „${bad.name}”: ${subAmountError(bad.qty, bad.unitId, dicts?.units ?? [])}`;
        }
    }
    const rowErrCount = Object.keys(rows).length;
    if (!items.some((i) => i.ingredientId > 0))
        errors.ingredients = 'Dodaj co najmniej jeden składnik.';
    else if (rowErrCount) errors.ingredients = `Popraw składniki (${rowErrCount}).`;

    let equipErr = 0;
    for (const e of f.equipment) {
        if (e.name.trim() && !e.equipmentId) {
            rows[e.id] = 'Wybierz sprzęt z listy albo dodaj go do słownika.';
            equipErr++;
        } else if (e.equipmentId && !capacityOk(e.capacity)) {
            rows[e.id] = 'Pojemność: wpisz liczbę litrów, np. 4 albo 1,5.';
            equipErr++;
        }
    }
    if (equipErr) errors.equipment = `Popraw sprzęt (${equipErr}).`;

    const sources = validateSources(f.sources);
    const srcErr = new Set(Object.keys(sources).map((k) => k.slice(0, k.indexOf(']') + 1))).size;
    if (srcErr) errors.sources = `Popraw źródła (${srcErr}).`;

    const steps = f.stepGroups.flatMap((g) => g.items);
    if (!steps.some((s) => s.text.trim())) errors.steps = 'Dodaj co najmniej jeden krok.';
    // Number as in the editor (continuous row numbering).
    const longAt = steps.findIndex((s) =>
        s.hints.some((h) => [...termPlainText(h).trim()].length > MAX_HINT_LEN)
    );
    if (longAt >= 0)
        errors.steps = `Krok ${longAt + 1}: wskazówka może mieć najwyżej ${MAX_HINT_LEN} znaków.`;
    // A ref to a removed row only blocks publishing; a draft can be saved and fixed later (as in the API).
    const missingAt = terms ? missingTermSteps(f, terms).findIndex(Boolean) : -1;
    if (missingAt >= 0)
        errors.steps = `Krok ${missingAt + 1}: oznaczonego pojęcia nie ma w słowniczku — wybierz inne albo usuń oznaczenie.`;
    const brokenAt = brokenSteps(f).findIndex(Boolean);
    if (brokenAt >= 0)
        errors.steps = `Krok ${brokenAt + 1}: składnik z odwołania został usunięty — wybierz inny albo usuń odwołanie.`;

    // blank steps aren't saved, so neither is their time
    const timeAt = steps.findIndex((s) => s.text.trim() && stepTimeError(s));
    if (timeAt >= 0)
        errors.steps = `Krok ${timeAt + 1}: popraw czas. ${stepTimeError(steps[timeAt]!)}`;

    const mise = miseError(f);
    if (mise.text) errors.mise = mise.text;

    return {
        errors,
        rows,
        sources,
        miseBlocksDraft: mise.blocksDraft,
        stepsBlockDraft: timeAt >= 0,
    };
}

/** Keys of rows that are saved (picked from the database); a ref to anything else is broken. */
export const savedKeys = (f: IRecipeForm) =>
    new Set(
        f.ingGroups.flatMap((g) => g.items.filter((i) => i.ingredientId > 0).map((i) => i.key))
    );

/** Per step (editor numbering): does it refer to a row that isn't in the recipe? */
export function brokenSteps(f: IRecipeForm): boolean[] {
    const keys = savedKeys(f);
    return f.stepGroups
        .flatMap((g) => g.items)
        .map((s) => stepRefs(s.text).some((r) => !keys.has(r.key)));
}

/** Per step (editor numbering): does the text or a hint mark a term that isn't in the glossary? */
export function missingTermSteps(f: IRecipeForm, terms: ITerm[]): boolean[] {
    const ids = new Set(terms.map((t) => t.id));
    return f.stepGroups
        .flatMap((g) => g.items)
        .map((s) => [s.text, ...s.hints].some((t) => termRefs(t).some((r) => !ids.has(r.id))));
}

/** Order of fields to scroll to on error (form element ids). */
export const ERROR_ORDER: [keyof FormErrors | string, string][] = [
    ['name', 'f-name'],
    ['portion', 'f-portion'],
    ['ingredients', 'f-ingredients'],
    ['equipment', 'f-equipment'],
    ['steps', 'f-steps'],
    ['mise', 'f-mise'],
    ['sources', 'f-sources'],
    ['taxonomy.dish', 'f-taxonomy-dish'],
    ['difficulty', 'f-difficulty'],
    ['time', 'f-time'],
    ['servings', 'f-servings'],
    ['portionWeight', 'f-weight'],
];
