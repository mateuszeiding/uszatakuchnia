// Time of a step in the recipe form: "ok. [od] – [do] min" or "chwila". Empty fields and "chwila" are different states:
// not given (null) and 0.

/** services.MaxStepMinutes: 7 days. */
export const MAX_STEP_MINUTES = 7 * 24 * 60;

export interface IStepTime {
    /** Minutes as typed; '' = not given. */
    timeFrom: string;
    timeTo: string;
    /** "chwila": a moment, whatever is in the fields. */
    moment: boolean;
}

export const stepTimeFields = (min: number | null, max: number | null): IStepTime => ({
    timeFrom: min === null || (min === 0 && !max) ? '' : String(min),
    timeTo: max ? String(max) : '',
    moment: min === 0 && !max,
});

/** null = fine; an empty time is fine too. */
export function stepTimeError(t: IStepTime): string | null {
    if (t.moment) return null;
    const from = t.timeFrom.trim();
    const to = t.timeTo.trim();
    if (!from && to) return 'Podaj najpierw pierwszą liczbę.';
    if ([from, to].some((x) => x && !/^\d+$/.test(x))) return 'Wpisz pełne minuty, np. 20.';
    if (to && Number(to) < Number(from)) return 'Druga liczba nie może być mniejsza.';
    if (Number(to || from) > MAX_STEP_MINUTES) return `Najwyżej ${MAX_STEP_MINUTES} minut (7 dni).`;
    return null;
}

/** For the request; a wrong time counts as not given (validate() blocks saving it). */
export function stepTimeOf(t: IStepTime): { timeMin: number | null; timeMax: number | null } {
    if (t.moment) return { timeMin: 0, timeMax: null };
    if (!t.timeFrom.trim() || stepTimeError(t)) return { timeMin: null, timeMax: null };
    const min = Number(t.timeFrom);
    const max = t.timeTo.trim() ? Number(t.timeTo) : min;
    return { timeMin: min, timeMax: max > min ? max : null };
}
