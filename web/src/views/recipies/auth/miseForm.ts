// "Mise en place" in the recipe form: rows (what, how, for which step, when), their errors, and the plan worked out
// live from the step times.

import { type IRecipeForm, newRowKey, savedKeys, uid } from './recipeForm';
import { stepTimeOf } from './stepTimeForm';

import { type IMiseItem, type IMiseTile, miseContext, miseRecipe } from '@/shared/utils/mise';
import { about, type IPlanRecipe, isShort, type MiseWhen, plan } from '@/shared/utils/misePlan';
import { pluralPL } from '@/shared/utils/quantity';
import { type IRefContext, stepRefs } from '@/shared/utils/stepRefs';

/** services.MaxMiseTextLen: the raw text, refs included. */
export const MAX_MISE_LEN = 500;
/** Above this many visible characters the row gets a warning, not an error. */
export const MISE_WARN_LEN = 140;

export interface IMiseRow {
    id: number;
    /** Stable key (readers' ticks are saved by it). */
    key: string;
    text: string;
    how: string;
    /** Id of the step row that needs it, so reordering steps moves the number along; null = the first step. An id
     *  that no step has (GONE_STEP after loading a draft) = the step was removed. */
    before: number | null;
    /** null = worked out from the step times. */
    when: MiseWhen | null;
}

/** No step has it: step row ids start at 1. */
export const GONE_STEP = 0;

export const blankMise = (): IMiseRow => ({
    id: uid(),
    key: newRowKey(),
    text: '',
    how: '',
    before: null,
    when: null,
});

const stepRows = (f: IRecipeForm) => f.stepGroups.flatMap((g) => g.items);

/** stepIds: ids of the step rows in recipe order. */
export function miseRows(items: IMiseItem[] | undefined, stepIds: number[]): IMiseRow[] {
    return (items ?? []).map((m) => ({
        id: uid(),
        key: m.key || newRowKey(),
        text: m.text,
        how: m.how ?? '',
        before:
            m.beforeStep === null ? (stepIds[0] ?? null) : (stepIds[m.beforeStep - 1] ?? GONE_STEP),
        when: m.when ?? null,
    }));
}

/** Rows to save: blank ones are skipped; numbers are those the steps get on save (blank steps are skipped too). */
export function misePayload(f: IRecipeForm): IMiseItem[] {
    const saved = stepRows(f).filter((s) => s.text.trim());
    return f.mise
        .filter((m) => m.text.trim())
        .map((m) => ({
            key: m.key,
            text: m.text.trim(),
            how: m.how.trim() || null,
            when: m.when,
            beforeStep: m.before === null ? null : saved.findIndex((s) => s.id === m.before) + 1,
        }));
}

/** The plan as the reader will see it, with the step numbers of the editor. ctx: refs as in the steps. */
export function formPlan(f: IRecipeForm, ctx: IRefContext): IPlanRecipe<IMiseTile> {
    const steps = stepRows(f);
    const items = f.mise
        .filter((m) => m.text.trim())
        .map((m) => ({
            key: m.key,
            text: m.text,
            how: m.how.trim() || null,
            when: m.when,
            beforeStep: m.before === null ? 1 : steps.findIndex((s) => s.id === m.before) + 1,
        }));
    return miseRecipe(
        steps.map((s, i) => {
            // a blank step isn't saved, so it takes no time
            const time = s.text.trim() ? stepTimeOf(s) : { timeMin: 0, timeMax: null };
            return {
                stepNo: i + 1,
                optional: s.optional,
                prep: s.prep,
                prepLead: s.prepLead.trim() || null,
                ...time,
            };
        }),
        items,
        miseContext(ctx, items)
    );
}

/** What the app would choose for the item, without the author's choice: "może poczekać, ok. 15 min". */
export function autoWhen(r: IPlanRecipe, key: string): string {
    const auto = plan({
        ...r,
        items: r.items.map((m) => (m.key === key ? { ...m, when: null } : m)),
    });
    const w = auto.windows.find((x) => x.items.some((m) => m.key === key));
    return w && !isShort(w) ? `może poczekać, ${about(w.lo, w.hi, w.gap)}` : 'przed startem';
}

export interface IMiseIssue {
    kind: 'step' | 'blank-step' | 'ing' | 'long' | 'no-text';
    text: string;
}

/** Errors per row, in row order. "long" and "no-text" block a draft too, the rest only publishing. */
export function miseIssues(f: IRecipeForm): IMiseIssue[][] {
    const keys = savedKeys(f);
    const steps = new Map(stepRows(f).map((s) => [s.id, s]));
    return f.mise.map((m) => {
        const text = m.text.trim();
        if (!text)
            return m.how.trim()
                ? [{ kind: 'no-text', text: 'Wybierz składnik albo usuń ten wiersz.' }]
                : [];
        const out: IMiseIssue[] = [];
        if (m.before !== null) {
            const step = steps.get(m.before);
            if (!step)
                out.push({
                    kind: 'step',
                    text: 'Krok, do którego to było, został usunięty. Wybierz inny krok albo usuń przygotowanie.',
                });
            else if (!step.text.trim())
                out.push({
                    kind: 'blank-step',
                    text: 'Krok, do którego to jest, nie ma treści. Uzupełnij go albo wybierz inny krok.',
                });
        }
        if (stepRefs(text).some((r) => !keys.has(r.key)))
            out.push({
                kind: 'ing',
                text: 'Składnik z odwołania został usunięty. Wybierz inny albo usuń odwołanie.',
            });
        const len = [...text].length;
        if (len > MAX_MISE_LEN)
            out.push({
                kind: 'long',
                text: `Za długie: ${len} z ${MAX_MISE_LEN} znaków, razem z odwołaniami. Skróć, żeby zapisać.`,
            });
        return out;
    });
}

const count = (n: number) => `${n} ${pluralPL(n, 'przygotowanie', 'przygotowania', 'przygotowań')}`;

/** Message for the whole section; blocksDraft = the API wouldn't take even a draft. */
export function miseError(f: IRecipeForm): { text: string | null; blocksDraft: boolean } {
    const issues = miseIssues(f);
    const long = issues.filter((i) => i.some((x) => x.kind === 'long')).length;
    if (long)
        return {
            text: `Skróć ${count(long)}: najwyżej ${MAX_MISE_LEN} znaków.`,
            blocksDraft: true,
        };
    const empty = issues.filter((i) => i.some((x) => x.kind === 'no-text')).length;
    if (empty)
        return {
            text: `Wybierz składnik: brakuje go w ${empty} ${pluralPL(empty, 'wierszu', 'wierszach', 'wierszach')}.`,
            blocksDraft: true,
        };
    const bad = issues.filter((i) => i.length).length;
    return {
        text: bad
            ? `Nie można opublikować: popraw ${count(bad)} w sekcji Mise en place. Szkic zapiszesz bez tego.`
            : null,
        blocksDraft: false,
    };
}
