// "Mise en place": the preparations of a recipe as tiles for the plan, and the screens of cooking mode.
// What goes where (before the start / can wait / not ahead) is worked out in misePlan.ts.

import {
    type IPlanItem,
    type IPlanRecipe,
    laterItems,
    type MiseWhen,
    type StepTime,
} from '@/shared/utils/misePlan';
import { resumeIndex } from '@/shared/utils/progress';
import { type IRefContext, parseStep, resolveRef, stepRefs } from '@/shared/utils/stepRefs';
import { chosenSub, lowerFirst, optionName } from '@/shared/utils/substitutes';

export interface IMiseItem {
    /** Stable key; ticks are saved by it. */
    key: string;
    /** Ingredient refs, with an optional name before them ("sos {{ing:a}} {{ing:b}}"), or an older whole sentence. */
    text: string;
    /** "w paski", up to 40 characters; null = `text` is shown as a sentence, without quantities. */
    how: string | null;
    /** The step that needs it; null = step 1. A draft may point at a removed step (0 or past the end). */
    beforeStep: number | null;
    /** The author's choice; null = worked out from the step times. */
    when: MiseWhen | null;
}

/** Matches services.MaxMiseHowLen. */
export const MAX_HOW_LEN = 40;

export interface IMiseStep {
    stepNo: number;
    optional: boolean;
    prep: boolean;
    prepLead: string | null;
    /** Minutes; null = not given, 0 = a moment. */
    timeMin: number | null;
    timeMax: number | null;
}

export interface IMiseTile extends IPlanItem {
    /** '' = a list of ingredients without a name of its own. */
    name: string;
    /** Quantities of the ingredients; empty for a sentence and for a thing outside the ingredients. */
    parts: { qty: string; name: string }[];
    /** Several ingredients in one action: one tile across the whole row. */
    wide: boolean;
    how: string | null;
    optional: boolean;
    /** "zamiast: boczek wędzony", when a substitute is chosen. */
    swap: string | null;
}

/**
 * Quantities as in the steps, but fractions and "reszta" count within the preparations only: the same onion is
 * both chopped and added. No glossary terms: the tile is a button, so a term button can't sit inside it.
 */
export const miseContext = (ctx: IRefContext, items: { text: string }[]): IRefContext => ({
    ...ctx,
    steps: items.map((i) => i.text),
    terms: [],
});

/** An older sentence longer than this takes the whole row: in a narrow tile it would run to five lines and more. */
const LONG_SENTENCE = 45;

/** The sentence without quantities: "Pokrój cebulę {{ing:x}} w kostkę." → "Pokrój cebulę w kostkę." */
const sentence = (text: string) =>
    parseStep(text)
        .map((s, i, all) =>
            typeof s !== 'string'
                ? ''
                : // a comma that only separated refs goes with them
                  i && typeof all[i + 1] === 'object' && /^\s*,\s*$/.test(s)
                  ? ' '
                  : s
        )
        .join('')
        .replace(/\s+/g, ' ')
        .replace(/ ([,.;:!?)])/g, '$1')
        .trim();

/** The author's name before the refs ("sos {{ing:a}}, {{ing:b}}"); null = the text is a sentence around them. */
function nameBefore(text: string): string | null {
    const segs = parseStep(text.trim());
    const first = segs.findIndex((s) => typeof s !== 'string');
    if (first < 0) return text.trim();
    if (segs.slice(first).some((s) => typeof s === 'string' && !/^[\s,+]*$/.test(s))) return null;
    return typeof segs[0] === 'string' ? segs[0].replace(/[\s:,]+$/, '').trim() : '';
}

function tile(m: IMiseItem, before: number, step: IMiseStep, ctx: IRefContext): IMiseTile {
    const rows = stepRefs(m.text).flatMap((ref) => {
        const ing = ctx.ingredients.find((i) => i.key === ref.key);
        if (!ing) return [];
        const sub = chosenSub(ing, ctx.subs);
        const unit = ctx.units.find((u) => u.id === ing.unitId);
        return [
            {
                // "do smaku" has no number to scale: the unit says it all
                qty: resolveRef(ref, ctx)?.qty ?? (unit?.noQty ? unit.name : ''),
                name: lowerFirst(optionName(ing, sub)),
                main: lowerFirst(ing.ingredientName),
                replaced: !!sub && !sub.mix,
                changed: !!sub,
                optional: ing.optional,
            },
        ];
    });
    const label = nameBefore(m.text);
    const replaced = rows.filter((r) => r.replaced);
    const base = {
        key: m.key,
        before,
        when: m.when,
        wide: rows.length > 1,
        how: m.how,
        optional: step.optional || (rows.length > 0 && rows.every((r) => r.optional)),
    };
    if (!m.how && label !== '') {
        const name = sentence(m.text);
        return {
            ...base,
            name,
            wide: base.wide || name.length > LONG_SENTENCE,
            parts: [],
            // the sentence names the main ingredient, so the line has to name the chosen one too
            swap: replaced.length
                ? replaced.map((r) => `${r.name} zamiast: ${r.main}`).join(', ')
                : null,
        };
    }
    const single = rows.length === 1 ? rows[0]! : null;
    return {
        ...base,
        name: single ? (single.changed ? single.name : label || single.name) : (label ?? ''),
        parts: rows.map(({ qty, name }) => ({ qty, name })),
        swap: replaced.length ? `zamiast: ${replaced.map((r) => r.main).join(', ')}` : null,
    };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Dzień wcześniej", "12 h wcześniej"; without a lead just "Przygotuj wcześniej". */
const prepLabel = (s: IMiseStep) =>
    !s.prepLead
        ? 'Przygotuj wcześniej'
        : cap(s.prepLead.endsWith('wcześniej') ? s.prepLead : `${s.prepLead} wcześniej`);

const stepTime = (s: IMiseStep): StepTime =>
    s.timeMin === null ? null : [s.timeMin, s.timeMax ?? s.timeMin];

/** The recipe as misePlan.ts wants it. Preparations of a removed step (drafts) are left out. */
export function miseRecipe(
    steps: IMiseStep[],
    items: IMiseItem[],
    ctx: IRefContext
): IPlanRecipe<IMiseTile> {
    return {
        time: steps.map(stepTime),
        prep: Object.fromEntries(steps.filter((s) => s.prep).map((s) => [s.stepNo, prepLabel(s)])),
        optional: steps.filter((s) => s.optional).map((s) => s.stepNo),
        items: items.flatMap((m) => {
            const before = m.beforeStep ?? 1;
            const step = steps.find((s) => s.stepNo === before);
            return step ? [tile(m, before, step, ctx)] : [];
        }),
    };
}

// ─── Cooking mode ──────────────────────────────────────────────────────────────

/** "Zanim zaczniesz", the plan, "Przed krokiem N", step N. */
export type CookScreen = 'before' | 'plan' | `mise-${number}` | `step-${number}`;

export const screenStep = (s: CookScreen): number | null =>
    s.startsWith('step-') ? Number(s.slice(5)) : null;
export const screenMise = (s: CookScreen): number | null =>
    s.startsWith('mise-') ? Number(s.slice(5)) : null;

/** Things that could wait (or couldn't be done ahead) and aren't ticked. */
export const miseLeft = <T extends IPlanItem>(r: IPlanRecipe<T>, ticked: string[]): T[] =>
    laterItems(r).filter((m) => !ticked.includes(m.key));

/**
 * "Zanim zaczniesz" → the plan → steps. "Przed krokiem N" only while something for the step isn't ticked, or while
 * the reader is on that screen (`at`): ticking the last thing must not take it away from under them.
 */
export function cookScreens(
    steps: { stepNo: number }[],
    left: IPlanItem[],
    show: { before: boolean; plan: boolean },
    at?: CookScreen
): CookScreen[] {
    return [
        ...(show.before ? (['before'] as const) : []),
        ...(show.plan ? (['plan'] as const) : []),
        ...steps.flatMap(({ stepNo }): CookScreen[] => {
            const mise: CookScreen = `mise-${stepNo}`;
            return at === mise || left.some((m) => m.before === stepNo)
                ? [mise, `step-${stepNo}`]
                : [`step-${stepNo}`];
        }),
    ];
}

/**
 * Where cooking mode opens: with no step checked, on the first screen; otherwise on the next step
 * (progress.resumeIndex), or on "Przed krokiem N" while something for it isn't ticked.
 */
export function resumeScreen(
    screens: CookScreen[],
    steps: { stepNo: number; optional: boolean }[],
    done: number[]
): CookScreen {
    const next = resumeIndex(steps, done);
    if (next < 0) return screens[0]!;
    const { stepNo } = steps[next]!;
    const mise: CookScreen = `mise-${stepNo}`;
    return screens.includes(mise) ? mise : `step-${stepNo}`;
}
