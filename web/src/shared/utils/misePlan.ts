// How preparations split into "before the start", windows of time and "not ahead". Ported 1:1 from the design
// (os-main.jsx: span, plan, about, Track); the numbers and thresholds are the owner's decisions.

/** Minutes from–to of a step; [0, 0] = a moment, null = not given (never the same as 0). */
export type StepTime = [number, number] | null;

/** The author's "when": always before the start, can always wait, can't be done ahead. */
export type MiseWhen = 'start' | 'later' | 'fresh';

export interface IPlanItem {
    key: string;
    /** Number of the step that needs it. */
    before: number;
    /** null = worked out from the step times. */
    when: MiseWhen | null;
}

export interface IPlanRecipe<T extends IPlanItem = IPlanItem> {
    /** By step number − 1. */
    time: StepTime[];
    items: T[];
    /** Steps done ahead ("Przygotuj wcześniej"): number → label. Not counted in the time. */
    prep?: Record<number, string>;
    /** Numbers of optional steps; not counted either, except the one on the screen. */
    optional?: number[];
}

export interface ISpan {
    lo: number;
    hi: number;
    /** Some step has no time, so `lo` is a minimum and nothing is known about the maximum. */
    gap: boolean;
    /** Optional steps left out. */
    opt: number[];
}

export interface IWindow<T extends IPlanItem = IPlanItem> extends ISpan {
    before: number;
    items: T[];
    /** From the start of cooking; null when some step on the way has no time. */
    end: ISpan | null;
}

export interface IPlan<T extends IPlanItem = IPlanItem> {
    /** For steps done ahead. */
    day: T[];
    start: T[];
    windows: IWindow<T>[];
    fresh: T[];
}

/** Sum of steps from..to−1. `live`: the first one is on the screen, so it counts even when optional. */
export function span(r: IPlanRecipe, from: number, to: number, live = false): ISpan {
    const o: ISpan = { lo: 0, hi: 0, gap: false, opt: [] };
    for (let n = from; n < to; n++) {
        if (r.prep?.[n]) continue;
        if (r.optional?.includes(n) && !(live && n === from)) {
            o.opt.push(n);
            continue;
        }
        const t = r.time[n - 1];
        if (!t) {
            o.gap = true;
            continue;
        }
        o.lo += t[0];
        o.hi += t[1];
    }
    return o;
}

/** The shortest window worth showing with minutes. */
export const MIN_WINDOW = 10;
/** Minutes a window needs for n things: a safety limit, not an estimate of the chopping. */
const need = (n: number) => Math.max(MIN_WINDOW, 5 * n);

/**
 * A window is the time since the previous deadline (or the start). Too short, by its lower number → its things go
 * before the start, unless the author says they can wait.
 */
export function plan<T extends IPlanItem>(r: IPlanRecipe<T>): IPlan<T> {
    const out: IPlan<T> = { day: [], start: [], windows: [], fresh: [] };
    let prev = 1;
    for (const before of [...new Set(r.items.map((m) => m.before))].sort((a, b) => a - b)) {
        const all = r.items.filter((m) => m.before === before);
        if (r.prep?.[before]) {
            out.day.push(...all);
            continue;
        }
        out.fresh.push(...all.filter((m) => m.when === 'fresh'));
        out.start.push(...all.filter((m) => m.when === 'start'));
        const rest = all.filter((m) => !m.when || m.when === 'later');
        if (!rest.length) continue;
        const s = span(r, prev, before);
        const ok = s.lo >= need(rest.length);
        if (!ok) out.start.push(...rest.filter((m) => !m.when));
        const wait = ok ? rest : rest.filter((m) => m.when === 'later');
        if (!wait.length) continue;
        const total = span(r, 1, before);
        out.windows.push({ before, items: wait, ...s, end: total.gap ? null : total });
        prev = before;
    }
    return out;
}

/** Things shown again next to the steps: from "Może poczekać" and "Tego nie rób wcześniej", never from before the start. */
export function laterItems<T extends IPlanItem>(r: IPlanRecipe<T>): T[] {
    const p = plan(r);
    const keys = new Set([...p.windows.flatMap((w) => w.items), ...p.fresh].map((m) => m.key));
    return r.items.filter((m) => keys.has(m.key));
}

const num = (x: number) => String(x).replace('.', ',');

/** "ok. 20–25 min": exact up to 10 min, then by 5, from 90 min by half an hour; "from" down, "to" up. */
export function about(lo: number, hi: number, gap = false): string {
    const top = gap ? lo : hi;
    const hours = top >= 90;
    const step = hours ? 30 : top > 10 ? 5 : 1;
    const a = Math.floor(lo / step) * step;
    const b = gap ? a : Math.ceil(top / step) * step;
    const f = (x: number) => num(hours ? x / 60 : x);
    return `${gap ? 'co najmniej ' : ''}ok. ${a === b ? f(b) : `${f(a)}–${f(b)}`} ${hours ? 'godz.' : 'min'}`;
}

/** Too short to show minutes: only the author's "can always wait" gets here. */
export const isShort = (w: ISpan) => w.lo < MIN_WINDOW;

export const windowTitle = (w: IWindow) =>
    isShort(w) ? `Przed krokiem ${w.before}` : `Masz ${about(w.lo, w.hi, w.gap)}`;

/** Parts of the line under a window; it wraps only between them. The sum from the start only when it differs. */
export function windowFoot(w: IWindow): string[] {
    if (isShort(w)) return [];
    const out = [`do kroku ${w.before}`];
    if (w.end && (w.end.lo !== w.lo || w.end.hi !== w.hi))
        out.push(`${about(w.end.lo, w.end.hi)} od startu`);
    if (w.opt.length) out.push(`bez opcjonalnego kroku ${w.opt.join(' i ')}`);
    return out;
}

// ─── The bar ───────────────────────────────────────────────────────────────────

/** Known length of a window: with a gap only its minimum. */
export const windowLength = (w: ISpan) => (w.gap ? w.lo : w.hi);

/** Minutes in one cell, the same for the whole recipe. */
export const cellUnit = (windows: ISpan[]) =>
    Math.max(0, ...windows.map(windowLength)) > 60 ? 30 : 5;

export type Cell = 'sure' | 'maybe' | 'past';

/** Cells of a window: certain, possible, and (with `left` minutes to go) already past. */
export function cells(w: ISpan, unit: number, left?: number): Cell[] {
    const len = windowLength(w);
    const n = Math.max(1, w.gap ? Math.floor(len / unit) : Math.ceil(len / unit));
    const sure = Math.max(1, Math.floor(w.lo / unit));
    const past = n - (left === undefined ? n : Math.ceil(left / unit));
    return Array.from({ length: n }, (_, i) => (i < past ? 'past' : i < sure ? 'sure' : 'maybe'));
}

/** Only when a cell isn't 5 minutes or some bar starts with a dashed one. */
export function legend(windows: ISpan[]): string {
    const shown = windows.filter((w) => !isShort(w));
    const unit = cellUnit(windows);
    return [
        shown.length && unit !== 5 && `1 kratka to ok. ${unit} min.`,
        shown.some((w) => w.gap) && 'Przerywana: krok bez podanego czasu.',
    ]
        .filter(Boolean)
        .join(' ');
}

// ─── Cooking mode ──────────────────────────────────────────────────────────────

export interface IAhead<T extends IPlanItem = IPlanItem> {
    before: number;
    items: T[];
    title: string;
    /** The time is known: show the bar and "do kroku N". */
    known: boolean;
    window: IWindow<T> | null;
    /** Minutes left, for the bar. */
    left: number;
}

/** The nearest things not ticked yet, seen from the start of step n (the clock doesn't run). */
export function ahead<T extends IPlanItem>(
    r: IPlanRecipe<T>,
    n: number,
    done: string[]
): IAhead<T> | null {
    const next = laterItems(r).filter(
        (m) => !done.includes(m.key) && m.before > n && (m.when !== 'fresh' || m.before === n + 1)
    );
    if (!next.length) return null;
    const before = Math.min(...next.map((m) => m.before));
    const s = span(r, n, before, true);
    const unknown = s.gap && s.lo < 5;
    const now = s.hi === 0 && !s.gap;
    return {
        before,
        items: next.filter((m) => m.before === before),
        title: now
            ? `Potrzebne zaraz, w kroku ${before}`
            : unknown
              ? `Potrzebne przed krokiem ${before}`
              : `Masz jeszcze ${about(s.lo, s.hi, s.gap)}`,
        known: !unknown && s.hi > 0,
        window: plan(r).windows.find((w) => w.before === before) ?? null,
        left: windowLength(s),
    };
}
