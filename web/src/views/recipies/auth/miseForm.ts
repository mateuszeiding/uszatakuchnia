// "Mise en place" in the recipe form: rows with a moment ("Na start" / "Przed krokiem N") and their errors.

import { type IRecipeForm, newRowKey, savedKeys, uid } from './recipeForm';

import type { IMiseItem } from '@/shared/utils/mise';
import { pluralPL } from '@/shared/utils/quantity';
import { stepRefs, termPlainText } from '@/shared/utils/stepRefs';

/** services.MaxMiseTextLen: the raw text, refs included. */
export const MAX_MISE_LEN = 500;
/** Above this many visible characters the row gets a warning, not an error. */
export const MISE_WARN_LEN = 140;

export interface IMiseRow {
    id: number;
    /** Stable key (readers' ticks are saved by it). */
    key: string;
    text: string;
    /** Id of the step row it's done before, so reordering steps moves the number along; null = at the start. An id
     *  that no step has (GONE_STEP after loading a draft) = the step was removed. */
    before: number | null;
}

/** No step has it: step row ids start at 1. */
export const GONE_STEP = 0;

export const blankMise = (): IMiseRow => ({ id: uid(), key: newRowKey(), text: '', before: null });

const stepRows = (f: IRecipeForm) => f.stepGroups.flatMap((g) => g.items);

/** stepIds: ids of the step rows in recipe order. */
export function miseRows(items: IMiseItem[] | undefined, stepIds: number[]): IMiseRow[] {
    return (items ?? []).map((m) => ({
        id: uid(),
        key: m.key || newRowKey(),
        text: m.text,
        before: m.beforeStep === null ? null : (stepIds[m.beforeStep - 1] ?? GONE_STEP),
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
            beforeStep: m.before === null ? null : saved.findIndex((s) => s.id === m.before) + 1,
        }));
}

export interface IMiseIssue {
    kind: 'step' | 'blank-step' | 'ing' | 'long';
    text: string;
}

/** Errors per row, in row order. "long" blocks a draft too, the rest only publishing. */
export function miseIssues(f: IRecipeForm): IMiseIssue[][] {
    const keys = savedKeys(f);
    const steps = new Map(stepRows(f).map((s) => [s.id, s]));
    return f.mise.map((m) => {
        const text = m.text.trim();
        if (!text) return [];
        const out: IMiseIssue[] = [];
        if (m.before !== null) {
            const step = steps.get(m.before);
            if (!step)
                out.push({
                    kind: 'step',
                    text: 'Krok, przed którym to było, został usunięty. Wybierz inny moment albo usuń przygotowanie.',
                });
            else if (!step.text.trim())
                out.push({
                    kind: 'blank-step',
                    text: 'Krok, przed którym to jest, nie ma treści. Uzupełnij go albo wybierz inny moment.',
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
    const bad = issues.filter((i) => i.length).length;
    return {
        text: bad
            ? `Nie można opublikować: popraw ${count(bad)} w sekcji Mise en place. Szkic zapiszesz bez tego.`
            : null,
        blocksDraft: false,
    };
}

const EXCERPT_LEN = 30;

/** Start of a step for the moment picker: "Dodaj cukinię i podsmażoną…". */
export function stepExcerpt(text: string): string {
    const plain = termPlainText(text)
        .replace(/\s*\{\{[^{}]*\}\}/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if ([...plain].length <= EXCERPT_LEN) return plain;
    const cut = plain.slice(0, EXCERPT_LEN + 1);
    const space = cut.lastIndexOf(' ');
    return `${cut.slice(0, space > 0 ? space : EXCERPT_LEN).replace(/[\s,.;:–—-]+$/, '')}…`;
}
