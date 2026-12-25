// "Mise en place": what to prepare and when. An add-on to the recipe; steps keep their numbers and progress.

import { resumeIndex } from '@/shared/utils/progress';
import { pluralPL } from '@/shared/utils/quantity';
import type { IRefContext } from '@/shared/utils/stepRefs';

export interface IMiseItem {
    /** Stable key; ticks are saved by it. */
    key: string;
    /** One action, with ingredient refs as in a step. */
    text: string;
    /** Step number; null = at the start. A draft may point at a removed step (0 or past the end). */
    beforeStep: number | null;
}

interface IStepLike {
    stepNo: number;
    optional: boolean;
}

export interface IMiseGroup {
    before: number | null;
    label: string;
    items: IMiseItem[];
}

export type CookScreen =
    | { kind: 'before' }
    | { kind: 'mise'; before: number | null; items: IMiseItem[] }
    | { kind: 'step'; index: number };

/** Items of one moment, in the author's order. */
export const miseBefore = (items: IMiseItem[], before: number | null) =>
    items.filter((i) => i.beforeStep === before);

/** "Na start", then "Przed krokiem N" ascending; empty moments and removed steps are left out. */
export function miseGroups(items: IMiseItem[], steps: IStepLike[]): IMiseGroup[] {
    return [null, ...steps.map((s) => s.stepNo)]
        .map((before) => ({
            before,
            label: before === null ? 'Na start' : `Przed krokiem ${before}`,
            items: miseBefore(items, before),
        }))
        .filter((g) => g.items.length);
}

/** Cooking mode screens: "Zanim zaczniesz" → "Mise en place" → steps, each after its own preparations. */
export function cookScreens(
    steps: IStepLike[],
    items: IMiseItem[],
    hasBefore: boolean
): CookScreen[] {
    const mise = (before: number | null): CookScreen[] => {
        const list = miseBefore(items, before);
        return list.length ? [{ kind: 'mise', before, items: list }] : [];
    };
    return [
        ...(hasBefore ? [{ kind: 'before' } as const] : []),
        ...mise(null),
        ...steps.flatMap((s, index): CookScreen[] => [...mise(s.stepNo), { kind: 'step', index }]),
    ];
}

/**
 * Where cooking mode opens: with no step checked, on the first screen; otherwise on the next step
 * (progress.resumeIndex), or on its preparations while some of them are not ticked.
 */
export function resumeScreen(
    screens: CookScreen[],
    steps: IStepLike[],
    done: number[],
    ticked: string[]
): number {
    const next = resumeIndex(steps, done);
    if (next < 0) return 0;
    const at = screens.findIndex((s) => s.kind === 'step' && s.index === next);
    const prev = screens[at - 1];
    return prev?.kind === 'mise' &&
        prev.before === steps[next]!.stepNo &&
        prev.items.some((i) => !ticked.includes(i.key))
        ? at - 1
        : at;
}

export const thingsLeft = (n: number) => `${n} ${pluralPL(n, 'rzecz', 'rzeczy', 'rzeczy')}`;

/**
 * Quantities as in the steps, but fractions and "reszta" count within the preparations only: the same onion is
 * both chopped and added. No glossary terms: the row is a button, so a term button can't sit inside it.
 */
export const miseContext = (ctx: IRefContext, items: { text: string }[]): IRefContext => ({
    ...ctx,
    steps: items.map((i) => i.text),
    terms: [],
});
