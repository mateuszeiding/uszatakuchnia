// The ingredient tree in the panel and the recipe form: general ingredient → kind → variety, at most three levels.
// The level isn't stored; it follows from parentId.

import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import { shortName, sortKinds } from '@/shared/utils/knowledgeTree';
import { normalize } from '@/shared/utils/search';

export const MAX_DEPTH = 3;
/** Same limit as in the API. */
export const MAX_SUMMARY = 160;

type Node = Pick<IngredientDto, 'id' | 'name' | 'parentId'>;

const byName = (a: Node, b: Node) => a.name.localeCompare(b.name, 'pl');

/** From the general ingredient down to the given one. */
export function pathOf<T extends Node>(id: number | null, all: T[]): T[] {
    const byId = new Map(all.map((i) => [i.id, i]));
    const out: T[] = [];
    for (let i = byId.get(id ?? 0); i && !out.includes(i); i = byId.get(i.parentId ?? 0))
        out.unshift(i);
    return out;
}

/** "ziemniaki › mączyste (typ C) › Bryza". */
export function pathLabel(path: Node[]): string {
    const root = path[0]?.name ?? '';
    return path.map((i, k) => (k ? shortName(i.name, root) : i.name)).join(' › ');
}

export const childrenOf = <T extends Node>(id: number, all: T[]): T[] =>
    sortKinds(all.filter((i) => i.parentId === id));

/** Levels from the ingredient down, itself included. */
const heightOf = (id: number, all: Node[]): number =>
    1 + Math.max(0, ...all.filter((i) => i.parentId === id).map((i) => heightOf(i.id, all)));

// ─── Table ────────────────────────────────────────────────────────────────────

export interface ITreeRow {
    ing: IngredientDto;
    level: number;
    /** Direct sub-ingredients. */
    inside: number;
    open: boolean;
    /** Opened by the search: it can't be closed. */
    forced: boolean;
    /** Matches the search itself (not only something above or below it). */
    hit: boolean;
}

/** Rows to show: open branches, and in a search the ones with a hit, with the way to it. match = null: no search. */
export function treeRows(
    all: IngredientDto[],
    opened: ReadonlySet<number>,
    match: ((i: IngredientDto) => boolean) | null
): ITreeRow[] {
    const kids = new Map<number | null, IngredientDto[]>();
    for (const i of all) kids.set(i.parentId, [...(kids.get(i.parentId) ?? []), i]);
    const inBranch = (i: IngredientDto): boolean =>
        !match || match(i) || (kids.get(i.id) ?? []).some(inBranch);
    const out: ITreeRow[] = [];
    const walk = (parent: number | null, level: number, underHit: boolean) => {
        for (const ing of (kids.get(parent) ?? []).sort(byName)) {
            if (!underHit && !inBranch(ing)) continue;
            const inside = kids.get(ing.id) ?? [];
            const hit = !!match?.(ing);
            const forced = !!match && inside.some(inBranch);
            const open = forced || opened.has(ing.id);
            out.push({ ing, level, inside: inside.length, open, forced, hit });
            if (open) walk(ing.id, level + 1, underHit || hit);
        }
    };
    walk(null, 1, false);
    return out;
}

// ─── Picking an ingredient ────────────────────────────────────────────────────

export interface IIngredientOption {
    ing: IngredientDto;
    /** The ingredient it sits under, without the repeated beginning; '' = a general one. */
    under: string;
}

/** Matching ingredients: general first, then kinds, then varieties; names starting with the query lead their level. */
export function searchIngredients(
    all: IngredientDto[],
    query: string,
    max: number
): IIngredientOption[] {
    const q = normalize(query.trim());
    return all
        .filter((i) => normalize(i.name).includes(q))
        .map((ing) => ({ ing, path: pathOf(ing.id, all) }))
        .sort(
            (a, b) =>
                a.path.length - b.path.length ||
                Number(!normalize(a.ing.name).startsWith(q)) -
                    Number(!normalize(b.ing.name).startsWith(q)) ||
                byName(a.ing, b.ing)
        )
        .slice(0, max)
        .map(({ ing, path }) => ({
            ing,
            under: path.length > 1 ? shortName(path[path.length - 2]!.name, path[0]!.name) : '',
        }));
}

// ─── Many varieties at once ───────────────────────────────────────────────────

export type VarietyState = 'new' | 'loose' | 'repeated' | 'here' | 'elsewhere' | 'above' | 'deep';

export interface IVarietyLine {
    name: string;
    summary: string;
    state: VarietyState;
    /** The existing ingredient (loose: can be moved here). */
    existing: IngredientDto | null;
    /** elsewhere: what it sits under. */
    under: string;
    tooLong: boolean;
}

/** One variety per line, a description after a spaced dash: "biała - do sałatek". */
export function parseVarieties(
    text: string,
    parent: IngredientDto,
    all: IngredientDto[],
    withPrefix: boolean
): IVarietyLine[] {
    const key = (s: string) => s.toLowerCase();
    const above = pathOf(parent.id, all);
    const root = above[0]?.name ?? parent.name;
    const byKey = new Map(all.map((i) => [key(i.name), i]));
    const seen = new Set<string>();
    return text
        .split('\n')
        .map((l) => l.trim().replace(/\s+/g, ' '))
        .filter(Boolean)
        .map((line) => {
            const [typed = '', ...rest] = line.split(/ [-–—] /);
            const full =
                withPrefix && !normalize(typed).startsWith(normalize(root))
                    ? `${root} ${typed}`
                    : typed;
            const existing = byKey.get(key(full)) ?? byKey.get(key(typed)) ?? null;
            const name = existing?.name ?? full;
            const summary = rest.join(' – ').trim();
            let state: VarietyState = 'new';
            if (seen.has(key(name))) state = 'repeated';
            else if (existing && above.includes(existing)) state = 'above';
            else if (existing?.parentId === parent.id) state = 'here';
            else if (existing?.parentId != null) state = 'elsewhere';
            else if (existing)
                state = above.length + heightOf(existing.id, all) > MAX_DEPTH ? 'deep' : 'loose';
            seen.add(key(name));
            return {
                name,
                summary,
                state,
                existing,
                under: all.find((i) => i.id === existing?.parentId)?.name ?? '',
                tooLong: [...summary].length > MAX_SUMMARY,
            };
        });
}
