import type {
    IKnowledgeCard,
    IKnowledgeListItem,
    IUpsertKnowledgeCard,
} from '@/data/dtos/knowledge/KnowledgeDto';
import { plural } from '@/shared/utils/challenges';
import { slugify } from '@/shared/utils/knowledge';

/** The same limits as in the API (services/knowledge.go). */
export const LIMITS = {
    name: 120,
    slug: 140,
    alias: 80,
    summary: 160,
    alt: 255,
    factName: 60,
    factValue: 120,
    factNote: 120,
    group: 60,
};

export interface IFactRow {
    id: number;
    name: string;
    value: string;
    note: string;
}

export interface IKnowledgeForm {
    name: string;
    /** Empty = from the name. */
    slug: string;
    aliases: string[];
    topicId: number | null;
    groupId: number | null;
    summary: string;
    body: string;
    image: string | null;
    alt: string;
    /** Empty rows are skipped on save. */
    facts: IFactRow[];
    ingredientId: number | null;
    termIds: number[];
    draft: boolean;
}

let seq = 0;
export const blankFact = (): IFactRow => ({ id: ++seq, name: '', value: '', note: '' });

/** A new card starts as a draft. */
export function formFromCard(c?: IKnowledgeCard, topicId: number | null = null): IKnowledgeForm {
    return {
        name: c?.name ?? '',
        slug: c?.slug ?? '',
        aliases: [...(c?.aliases ?? [])],
        topicId: c?.topic.id ?? topicId,
        groupId: c?.group?.id ?? null,
        summary: c?.summary ?? '',
        body: c?.body ?? '',
        image: c?.image?.url ?? null,
        alt: c?.image?.alt ?? '',
        facts: (c?.facts ?? []).map((f) => ({
            ...blankFact(),
            name: f.name,
            value: f.value,
            note: f.note ?? '',
        })),
        ingredientId: c?.links?.ingredient?.id ?? null,
        termIds: (c?.links?.terms ?? []).map((t) => t.id),
        draft: c ? c.status === 'draft' : true,
    };
}

const filledFacts = (f: IKnowledgeForm) =>
    f.facts.filter((r) => r.name.trim() || r.value.trim() || r.note.trim());

export function toPayload(f: IKnowledgeForm): IUpsertKnowledgeCard {
    return {
        name: f.name.trim(),
        slug: f.slug.trim(),
        aliases: f.aliases,
        topicId: f.topicId ?? 0,
        groupId: f.groupId,
        summary: f.summary.trim(),
        body: f.body.trim() || null,
        image: f.image ? { url: f.image, alt: f.alt.trim() } : null,
        facts: filledFacts(f).map((r) => ({
            name: r.name.trim(),
            value: r.value.trim(),
            note: r.note.trim() || null,
        })),
        ingredientId: f.ingredientId,
        termIds: f.termIds,
        status: f.draft ? 'draft' : 'published',
    };
}

/** Comparison for "unsaved changes": ignores row ids and empty rows. */
export const snapshot = (f: IKnowledgeForm) => JSON.stringify(toPayload(f));

/** A copy of the form as it was sent, for mergeSaved. */
export const copyForm = (f: IKnowledgeForm): IKnowledgeForm => JSON.parse(JSON.stringify(f));

/** The form after a save: fields edited since it was sent stay as they are, the rest comes from the server
 *  (e.g. the address made from the name). Fact rows always stay: the server only trims them, and new rows
 *  would take the focus away. */
export function mergeSaved(
    sent: IKnowledgeForm,
    now: IKnowledgeForm,
    server: IKnowledgeForm
): IKnowledgeForm {
    const same = (k: keyof IKnowledgeForm) => JSON.stringify(now[k]) === JSON.stringify(sent[k]);
    const edited = (Object.keys(now) as (keyof IKnowledgeForm)[]).filter((k) => !same(k));
    return {
        ...server,
        ...Object.fromEntries(edited.map((k) => [k, now[k]])),
        facts: now.facts,
    };
}

export const length = (s: string) => [...s.trim()].length;

/** Field errors; keys: name, slug, aliases, topicId, groupId, summary, alt, image, ingredientId, termIds, fact-<row id>. */
export function validateForm(f: IKnowledgeForm): Record<string, string> {
    const e: Record<string, string> = {};
    const tooLong = (what: string, max: number) => `${what} może mieć najwyżej ${max} znaków`;
    if (!f.name.trim()) e.name = 'Podaj nazwę';
    else if (length(f.name) > LIMITS.name) e.name = tooLong('Nazwa', LIMITS.name);
    const slug = f.slug.trim();
    if (slug && slug !== slugify(slug))
        e.slug = 'Adres: małe litery bez polskich znaków, cyfry i łączniki';
    if (!f.topicId) e.topicId = 'Wybierz temat';
    if (!f.summary.trim()) e.summary = 'Napisz krótki opis';
    else if (length(f.summary) > LIMITS.summary) e.summary = tooLong('Krótki opis', LIMITS.summary);
    if (f.image && !f.alt.trim()) e.alt = 'Opisz, co widać na zdjęciu';
    for (const r of filledFacts(f)) {
        if (!r.name.trim()) e[`fact-${r.id}`] = 'Podaj nazwę cechy';
        else if (!r.value.trim()) e[`fact-${r.id}`] = 'Podaj wartość';
    }
    return e;
}

/** API errors (422) → form keys; facts[i] counts only non-empty rows. */
export function mapServerErrors(
    fields: { field: string; message: string }[],
    f: IKnowledgeForm
): Record<string, string> {
    const rows = filledFacts(f);
    const e: Record<string, string> = {};
    for (const { field, message } of fields) {
        const m = /^facts\[(\d+)\]/.exec(field);
        const row = m && rows[Number(m[1])];
        const key = row
            ? `fact-${row.id}`
            : field.startsWith('aliases')
              ? 'aliases'
              : field === 'image.alt'
                ? 'alt'
                : field === 'image.url'
                  ? 'image'
                  : field;
        e[key] ??= message;
    }
    return e;
}

/** What stops leading to the card when it's deleted; empty = nothing does. */
export function deleteEffects(links: IKnowledgeListItem['links']): {
    kind: string;
    name: string;
    effect: string;
}[] {
    const out = (links?.terms ?? []).map((t) => ({
        kind: 'pojęcie słowniczka',
        name: t.name,
        effect: '— wyjaśnienie zostanie, zniknie link „Więcej”',
    }));
    const ing = links?.ingredient;
    if (ing)
        out.push({
            kind: 'składnik',
            name: ing.name,
            effect: `(${ing.usedIn} ${plural(ing.usedIn, 'przepis', 'przepisy', 'przepisów')}) — nazwa przestanie być podkreślona`,
        });
    return out;
}
