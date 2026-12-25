// Kinds and varieties on a knowledge card: general ingredient → kind → variety (potato → floury → Bryza).

import type {
    IKnowledgeFrom,
    IKnowledgeNode,
    IKnowledgeVariety,
} from '@/data/dtos/knowledge/KnowledgeDto';
import { normalize } from '@/shared/utils/search';
import { lowerFirst, ratingLabel, ratingRank, SUB_RATINGS } from '@/shared/utils/substitutes';

/** "ziemniaki mączyste (typ C)" under "ziemniaki" → "mączyste (typ C)": only where the general name stands next to it. */
export function shortName(name: string, root: string): string {
    const rest = name.slice(root.length + 1).trim();
    return rest && name.toLowerCase().startsWith(root.toLowerCase() + ' ') ? rest : name;
}

/** The same inside a sentence: a full name starts small ("Szalotka" → "szalotka"), a variety keeps its capital ("Bryza"). */
export function inlineName(name: string, root: string): string {
    const short = shortName(name, root);
    return short === name ? lowerFirst(name) : short;
}

const typeKey = (name: string) => name.match(/\((.+)\)/)?.[1] ?? name;

/** By the text in brackets (A, AB, B, BC, C), names without it A–Z among them. */
export const sortKinds = <T extends { name: string }>(nodes: T[]): T[] =>
    [...nodes].sort(
        (a, b) =>
            typeKey(a.name).localeCompare(typeKey(b.name), 'pl') ||
            a.name.localeCompare(b.name, 'pl')
    );

/** "Bryza, Gracja i inne". */
export const varietyNames = (nodes: IKnowledgeNode[], root: string, max: number): string =>
    nodes
        .slice(0, max)
        .map((n) => shortName(n.name, root))
        .join(', ') + (nodes.length > max ? ' i inne' : '');

const MAX_COMPARED = 3;

/** Names of the facts worth comparing: on the cards of at least two kinds, in the first kind's order. */
export function comparedFacts(kinds: IKnowledgeNode[]): string[] {
    const count = new Map<string, number>();
    for (const k of kinds)
        for (const name of new Set(k.facts.map((f) => f.name)))
            count.set(name, (count.get(name) ?? 0) + 1);
    return [...count]
        .filter(([, n]) => n > 1)
        .map(([name]) => name)
        .slice(0, MAX_COMPARED);
}

/** The fact shown after the kind's name in the filter: "mączyste (typ C): purée, kopytka". */
export const usedFor = (n: IKnowledgeNode): string | null =>
    n.facts.find((f) => f.name.toLowerCase() === 'do czego')?.value ?? null;

/** The node or something below it. */
export const holds = (n: IKnowledgeNode, id: number | null): boolean =>
    id != null && (n.id === id || n.children.some((c) => holds(c, id)));

// ─── A card opened from a recipe ──────────────────────────────────────────────

/** Address of a card opened from a recipe row: ?przepis=&skladnik=. */
export const recipeQuery = (recipeId: number, ingredientId: number): Record<string, string> => ({
    przepis: String(recipeId),
    skladnik: String(ingredientId),
});

/** What the recipe says about an ingredient; rank orders the list (0 = asked for, 9 = nothing). */
export interface IRecipeSay {
    rank: number;
    words: string | null;
}

export function recipeSays(from: IKnowledgeFrom | null, asked: boolean, id: number): IRecipeSay {
    if (asked) return { rank: 0, words: 'do tego przepisu' };
    const subs = from?.substitutes.filter((s) => s.ingredientId === id) ?? [];
    // the same ingredient both ways: the full swap describes it better
    const sub = subs.find((s) => !s.mix) ?? subs[0];
    if (!sub) return { rank: 9, words: null };
    const label = ratingLabel(sub.rating);
    return {
        rank: 1 + ratingRank(sub.rating),
        words: `${label ? `${label} ` : ''}zamiennik${sub.mix ? ' pół na pół' : ''}`,
    };
}

/** "Dobry zamiennik: …. Średni: …. Zamiennik bez oceny: …", empty groups dropped, the author's order inside. */
export function substituteGroups(from: IKnowledgeFrom, root: string) {
    const titles = ['Dobry', 'Średni', 'Awaryjny'];
    const out: { title: string; names: string }[] = [];
    for (let rank = 0; rank <= SUB_RATINGS.length; rank++) {
        const subs = from.substitutes.filter((s) => ratingRank(s.rating) === rank);
        if (!subs.length) continue;
        const rated = rank < SUB_RATINGS.length;
        out.push({
            // "zamiennik" once, in the first group; later "Średni: …" is clear
            title: rated ? titles[rank]! + (out.length ? '' : ' zamiennik') : 'Zamiennik bez oceny',
            names: subs
                .map((s) => (s.mix ? 'pół na pół z: ' : '') + inlineName(s.name, root))
                .join(', '),
        });
    }
    return out;
}

// ─── Search ───────────────────────────────────────────────────────────────────

/** Varieties whose own part of the name matches; the shared beginning ("ziemniaki") finds the card, not all of them. */
export function findVarieties(all: IKnowledgeVariety[], query: string): IKnowledgeVariety[] {
    const q = normalize(query.trim());
    if (!q) return [];
    return all
        .filter((v) => normalize(v.name).includes(q) && !normalize(v.root).includes(q))
        .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

/** "odmiana, mączyste (typ C)" / "rodzaj, ziemniaki". */
export const varietyPlace = (v: IKnowledgeVariety): string =>
    `${v.kind ? 'rodzaj' : 'odmiana'}, ${inlineName(v.parent, v.root)}`;
