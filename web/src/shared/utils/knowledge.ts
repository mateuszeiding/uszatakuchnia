import { normalize } from './search';

import type {
    IKnowledgeGroupRef,
    IKnowledgeListItem,
    IKnowledgeTopicRef,
} from '@/data/dtos/knowledge/KnowledgeDto';

type Named = Pick<IKnowledgeListItem, 'name' | 'aliases'>;

/** Search by name and other names, ignoring case and Polish characters. null = no match; alias = the one that matched. */
export function matchCard(card: Named, query: string): { alias: string | null } | null {
    const q = normalize(query.trim());
    if (!q || normalize(card.name).includes(q)) return { alias: null };
    const alias = card.aliases.find((a) => normalize(a).includes(q));
    return alias ? { alias } : null;
}

export interface IFoundCard {
    card: IKnowledgeListItem;
    alias: string | null;
}

export interface IKnowledgeSection {
    topic: IKnowledgeTopicRef;
    count: number;
    /** Only groups with cards; group null = cards outside groups, always last. */
    groups: { id: string; group: IKnowledgeGroupRef | null; cards: IFoundCard[] }[];
}

const bySort = (a: { sort: number; name: string }, b: { sort: number; name: string }) =>
    a.sort - b.sort || a.name.localeCompare(b.name, 'pl');

/** Matching cards as topic → group sections, in the author's order; cards A–Z. */
export function knowledgeSections(cards: IKnowledgeListItem[], query: string): IKnowledgeSection[] {
    const topics = new Map<number, IKnowledgeSection>();
    for (const card of [...cards].sort((a, b) => a.name.localeCompare(b.name, 'pl'))) {
        const m = matchCard(card, query);
        if (!m) continue;
        let topic = topics.get(card.topic.id);
        if (!topic)
            topics.set(card.topic.id, (topic = { topic: card.topic, count: 0, groups: [] }));
        topic.count++;
        const id = card.group ? `g-${card.group.id}` : `t-${card.topic.id}-inne`;
        let group = topic.groups.find((g) => g.id === id);
        if (!group) topic.groups.push((group = { id, group: card.group, cards: [] }));
        group.cards.push({ card, alias: m.alias });
    }
    const out = [...topics.values()].sort((a, b) => bySort(a.topic, b.topic));
    for (const t of out)
        t.groups.sort((a, b) =>
            a.group && b.group ? bySort(a.group, b.group) : a.group ? -1 : b.group ? 1 : 0
        );
    return out;
}

/** "długie" → "Długie": groups are stored in lower case, as they read mid-sentence. */
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "typ C" never breaks between the word and the letter. */
export const keepType = (s: string) => s.replace(/\(typ /g, '(typ\u00a0');

/** The address made from a name, for the form preview; the API does the same (services.Slugify). */
export const slugify = (s: string) =>
    normalize(s)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

export function levenshtein(a: string, b: string): number {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const row = [i];
        for (let j = 1; j <= b.length; j++)
            row[j] = Math.min(
                prev[j]! + 1,
                row[j - 1]! + 1,
                prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        prev = row;
    }
    return prev[b.length]!;
}

const MAX_TYPOS = 2;

/** The card a mistyped address most likely meant: at most 2 typos from its address, name or other name. */
export function nearestCard<T extends Named & { slug: string }>(
    cards: T[],
    typed: string
): T | null {
    const t = slugify(typed);
    let best: T | null = null;
    let min = MAX_TYPOS + 1;
    for (const c of cards)
        for (const s of [c.slug, slugify(c.name), ...c.aliases.map(slugify)]) {
            // with a very short word two typos would match anything
            const d = levenshtein(t, s);
            if (d < min && d < s.length / 2) {
                best = c;
                min = d;
            }
        }
    return best;
}
