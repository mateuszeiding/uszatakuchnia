// The nearest value in the ingredient tree wins. Same as the Go package `traits` (shared cases in
// traits/testdata/resolve.json); the panel needs it to show the effect of a change before it's saved.

import { ALLERGENS } from './rules';

import type { IOwnTraits, ITraits } from '@/data/dtos/ingredients/TraitsDto';
import { unknownTraits } from '@/data/dtos/ingredients/TraitsDto';

export interface ITraitNode {
    id: number;
    parentId: number | null;
    name: string;
    ownTraits: IOwnTraits;
}

/** @param chain own traits, nearest first */
export function resolveChain(chain: IOwnTraits[]): ITraits {
    const out = unknownTraits();
    for (const own of [...chain].reverse()) {
        for (const [code, state] of Object.entries(own.allergens)) {
            if (state === 'unknown') delete out.allergens[code];
            else out.allergens[code] = state;
        }
        if (own.origin !== undefined) out.origin = own.origin;
        if (own.animalRennet) out.animalRennet = own.animalRennet;
        if (own.lactose) out.lactose = own.lactose;
    }
    return out;
}

export const sameTraits = (a: ITraits, b: ITraits) =>
    ALLERGENS.every(({ code }) => a.allergens[code] === b.allergens[code]) &&
    String(a.origin) === String(b.origin) &&
    (a.origin === null) === (b.origin === null) &&
    a.animalRennet === b.animalRennet &&
    a.lactose === b.lactose;

/** The ingredient and its ancestors, nearest first. */
export function chainOf<T extends { parentId: number | null }>(
    nodes: Map<number, T>,
    id: number | null
): T[] {
    const out: T[] = [];
    for (let n = id == null ? undefined : nodes.get(id); n && !out.includes(n); ) {
        out.push(n);
        n = n.parentId == null ? undefined : nodes.get(n.parentId);
    }
    return out;
}

/** A trait: an allergen code or one of the other fields. */
export type TraitKey = string;

export const ownValue = (own: IOwnTraits, key: TraitKey): unknown =>
    key === 'origin' || key === 'animalRennet' || key === 'lactose' ? own[key] : own.allergens[key];

/** What the nearest ancestor says and which one it is; null = nobody above says anything. */
export function inheritedValue<T>(ancestors: ITraitNode[], key: TraitKey) {
    const from = ancestors.find((n) => ownValue(n.ownTraits, key) !== undefined);
    return from ? { value: ownValue(from.ownTraits, key) as T, from: from.name } : null;
}

/** Everything below the ingredient, level by level. */
export function descendants(nodes: Map<number, ITraitNode>, id: number): ITraitNode[] {
    const out: ITraitNode[] = [];
    const queue = [id];
    while (queue.length) {
        const parent = queue.shift()!;
        for (const n of nodes.values())
            if (n.parentId === parent && n.id !== id && !out.includes(n)) {
                out.push(n);
                queue.push(n.id);
            }
    }
    return out;
}

export const byId = <T extends { id: number }>(list: T[]) => new Map(list.map((n) => [n.id, n]));

export function resolveTraits(nodes: Map<number, ITraitNode>, id: number): ITraits {
    const nearest = (x: number) => resolveChain(chainOf(nodes, x).map((n) => n.ownTraits));
    const own = nearest(id);
    const varieties = descendants(nodes, id)
        .map((n) => ({ name: n.name, traits: nearest(n.id) }))
        .filter((v) => !sameTraits(v.traits, own));
    return varieties.length ? { ...own, varieties } : own;
}
