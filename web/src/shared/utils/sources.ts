import type { IRecipeSource } from '@/data/dtos/recipe/RecipeDto';

/** Limits of a source (characters), same as in the API (services/sources.go). */
export const MAX_SOURCE_NAME_LEN = 200;
export const MAX_SOURCE_URL_LEN = 2048;
export const MAX_SOURCE_NOTE_LEN = 80;

/** Kind of a source, derived from its URL only: YouTube, Instagram / TikTok, any other page, no link. */
export type SourceKind = 'yt' | 'short' | 'web' | 'none';

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
    yt: 'film na YouTube',
    short: 'Instagram / TikTok',
    web: 'strona',
    none: 'bez linku',
};

const HTTP_URL = /^https?:\/\//i;

/** Host without the scheme, `www.` / `m.` and port; '' when the address can't be read. */
export function sourceDomain(url: string | null | undefined): string {
    if (!url) return '';
    const host = url
        .trim()
        .replace(HTTP_URL, '')
        .split(/[/?#]/)[0]!
        .replace(/:\d+$/, '')
        .toLowerCase();
    return host.replace(/^(www|m)\./, '');
}

export function sourceKind(url: string | null | undefined): SourceKind {
    if (!url || !url.trim()) return 'none';
    const h = sourceDomain(url);
    if (/(^|\.)youtube\.com$/.test(h) || h === 'youtu.be') return 'yt';
    if (/(^|\.)instagram\.com$/.test(h) || /(^|\.)tiktok\.com$/.test(h)) return 'short';
    return 'web';
}

/** `t=` value in seconds: 754, 754s, 12m34s, 1h2m3s; null when missing or unreadable. */
function parseT(v: string): number | null {
    if (/^\d+$/.test(v)) return Number(v);
    const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    if (!m || (!m[1] && !m[2] && !m[3])) return null;
    return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/**
 * Start time of a video link, as "m:ss" (or "h:mm:ss" from an hour): `?t=` / `&t=` in the query or
 * `#t=` in the fragment (YouTube takes both). Only for video links (YouTube, Instagram / TikTok): on other
 * pages `t=` is often a timestamp or a cache-buster. null when there is none or it is 0.
 */
export function sourceStartTime(url: string | null | undefined): string | null {
    if (!url) return null;
    const kind = sourceKind(url);
    if (kind !== 'yt' && kind !== 'short') return null;
    const m = url.match(/[?&#]t=([0-9hms]+)/i);
    if (!m) return null;
    const s = parseT(m[1]!.toLowerCase());
    if (!s) return null;
    const h = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

/** Same rule as the API: an http:// or https:// address with a host and no spaces. */
export function isValidSourceUrl(raw: string): boolean {
    const v = raw.trim();
    if (!HTTP_URL.test(v) || /\s/.test(v)) return false;
    try {
        return new URL(v).host !== '';
    } catch {
        return false;
    }
}

// ─── Form ────────────────────────────────────────────────────────────

export interface ISourceRow {
    id: number;
    name: string;
    url: string;
    note: string;
}

let seq = 0;
export const blankSource = (s?: Partial<IRecipeSource>): ISourceRow => ({
    id: ++seq,
    name: s?.name ?? '',
    url: s?.url ?? '',
    note: s?.note ?? '',
});

export const sourceRows = (list: IRecipeSource[] | undefined): ISourceRow[] =>
    (list ?? []).map((s) => blankSource(s));

const isBlank = (r: ISourceRow) => !r.name.trim() && !r.url.trim() && !r.note.trim();

/** Rows to save: trimmed, without blank ones; empty link / note = null. */
export const sourcesPayload = (rows: ISourceRow[]): IRecipeSource[] =>
    rows
        .filter((r) => !isBlank(r))
        .map((r) => ({
            name: r.name.trim(),
            url: r.url.trim() || null,
            note: r.note.trim() || null,
        }));

/** Field errors keyed `sources[i].name` / `.url` / `.note` (i = row index, blank rows included, like the API). */
export function validateSources(rows: ISourceRow[]): Record<string, string> {
    const errs: Record<string, string> = {};
    rows.forEach((r, i) => {
        if (isBlank(r)) return;
        const f = `sources[${i}]`;
        const name = r.name.trim();
        const url = r.url.trim();
        if (!name) errs[`${f}.name`] = 'Podaj nazwę — link sam nie wystarczy.';
        else if ([...name].length > MAX_SOURCE_NAME_LEN)
            errs[`${f}.name`] = `Nazwa może mieć najwyżej ${MAX_SOURCE_NAME_LEN} znaków`;
        if (url && !isValidSourceUrl(url))
            errs[`${f}.url`] = 'Link musi zaczynać się od https:// albo http://';
        else if ([...url].length > MAX_SOURCE_URL_LEN)
            errs[`${f}.url`] = `Link może mieć najwyżej ${MAX_SOURCE_URL_LEN} znaków`;
        if ([...r.note.trim()].length > MAX_SOURCE_NOTE_LEN)
            errs[`${f}.note`] = `„Co stąd jest” może mieć najwyżej ${MAX_SOURCE_NOTE_LEN} znaków`;
    });
    return errs;
}

// ─── Page ────────────────────────────────────────────────────────────

export interface ISourceView extends IRecipeSource {
    kind: SourceKind;
    domain: string;
    start: string | null;
    /** Kind for screen readers, plus "(otwiera się w nowej karcie)" for a link. */
    srText: string;
}

/**
 * A source as the page shows it. An address that isn't http(s) (a row inserted around the API, e.g. by
 * restore-recipe or by hand) is shown as a source without a link: no href, no domain, the "no link" icon.
 */
export function sourceView(s: IRecipeSource): ISourceView {
    const url = s.url && isValidSourceUrl(s.url) ? s.url.trim() : null;
    const kind = sourceKind(url);
    return {
        ...s,
        url,
        kind,
        domain: sourceDomain(url),
        start: sourceStartTime(url),
        srText: SOURCE_KIND_LABEL[kind] + (url ? ' (otwiera się w nowej karcie)' : ''),
    };
}
