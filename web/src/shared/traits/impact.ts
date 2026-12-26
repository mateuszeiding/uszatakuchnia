// What a change of an ingredient's traits does further down: its varieties and the recipes. For the question before saving.

import { byId, descendants, type ITraitNode, ownValue, resolveTraits } from './inherit';
import {
    allergenNames,
    ALLERGENS,
    allergenState,
    dishDiets,
    type ITraitItem,
    ORIGINS,
} from './rules';

import type { ITraits, OriginCode } from '@/data/dtos/ingredients/TraitsDto';
import type { IRecipeItem } from '@/data/dtos/recipe/RecipeDto';

export interface IImpact {
    /** The ingredient's own changes: names of the traits, before, after. */
    changes: { trait: string; from: string; to: string }[];
    varieties: { name: string; text: string }[];
    /** Varieties that keep their own value of a changed trait. */
    kept: { name: string; text: string }[];
    recipes: { name: string; text: string }[];
}

const STATE = {
    contains: 'zawiera',
    may: 'może zawierać',
    no: 'nie zawiera',
    unknown: 'nie wiadomo',
} as const;
export const allergenStateLabel = (s: keyof typeof STATE) => STATE[s];
export const RENNET_LABEL = { yes: 'tak', no: 'nie', unknown: 'nie wiadomo' } as const;
export const LACTOSE_LABEL = {
    yes: 'zawiera',
    traces: 'śladowe ilości',
    no: 'nie zawiera',
    unknown: 'nie wiadomo',
} as const;
export const originText = (o: OriginCode[] | null) => {
    if (!o) return 'nie wiadomo';
    if (!o.length) return 'nic z listy';
    return ORIGINS.filter((x) => o.includes(x.code))
        .map((x) => x.label)
        .join(', ');
};

/** Every trait as key → [name, value]; the comparison and the texts work on this. */
const flat = (t: ITraits): Map<string, [string, string]> =>
    new Map([
        ...ALLERGENS.map(({ code, label }): [string, [string, string]] => [
            code,
            [label, STATE[t.allergens[code] ?? 'unknown']],
        ]),
        ['origin', ['z czego jest', originText(t.origin)]],
        ['animalRennet', ['podpuszczka zwierzęca', RENNET_LABEL[t.animalRennet]]],
        ['lactose', ['laktoza', LACTOSE_LABEL[t.lactose]]],
    ]);

const changedKeys = (a: ITraits, b: ITraits) => {
    const [x, y] = [flat(a), flat(b)];
    return [...x.keys()].filter((k) => x.get(k)![1] !== y.get(k)![1]);
};

/** "mleko, soja: może zawierać; laktoza: nie zawiera": traits with the same value together. */
const describe = (t: ITraits, keys: string[]) => {
    const all = flat(t);
    const by = new Map<string, string[]>();
    for (const k of keys) {
        const [name, value] = all.get(k)!;
        by.set(value, [...(by.get(value) ?? []), name]);
    }
    return [...by].map(([value, names]) => `${names.join(', ')}: ${value}`).join('; ');
};

/** State of one allergen in a dish, the strongest one. */
function dishState(items: ITraitItem[], code: string) {
    const states = items.map((i) => allergenState(i.traits, code));
    return (['contains', 'may', 'unknown'] as const).find((s) => states.includes(s)) ?? 'no';
}

/** 'straci „bez glutenu”, dojdzie „może zawierać: gluten”'; '' = allergens and diets stay. */
export function recipeChange(before: ITraitItem[], after: ITraitItem[]): string {
    const [d, e] = [dishDiets(before), dishDiets(after)];
    const quote = (l: { label: string }[]) => l.map((x) => `„${x.label}”`).join(', ');
    const lost = d.filter((x, k) => x.verdict === 'yes' && e[k]!.verdict !== 'yes');
    const won = e.filter((x, k) => x.verdict === 'yes' && d[k]!.verdict !== 'yes');
    const moved = ALLERGENS.map(({ code }) => code).filter(
        (c) => dishState(before, c) !== dishState(after, c)
    );
    const now = (s: string) => moved.filter((c) => dishState(after, c) === s);
    const out: string[] = [];
    if (lost.length) out.push(`straci ${quote(lost)}`);
    if (won.length) out.push(`zyska ${quote(won)}`);
    for (const s of ['contains', 'may', 'unknown'] as const)
        if (now(s).length) out.push(`dojdzie „${STATE[s]}: ${allergenNames(now(s))}”`);
    if (now('no').length) out.push(`zniknie z alergenów: ${allergenNames(now('no'))}`);
    return out.join(', ');
}

/** @param nodes the tree as saved; `edited` replaces (or adds) the ingredient being saved. */
export function traitImpact(
    nodes: ITraitNode[],
    edited: ITraitNode,
    recipes: { name: string; items: IRecipeItem[] }[]
): IImpact {
    const before = byId(nodes);
    const after = new Map(before).set(edited.id, edited);
    const was = resolveTraits(before, edited.id);
    const is = resolveTraits(after, edited.id);
    const keys = changedKeys(was, is);

    const out: IImpact = { changes: [], varieties: [], kept: [], recipes: [] };
    for (const k of keys) {
        const [name, from] = flat(was).get(k)!;
        const to = flat(is).get(k)![1];
        const same = out.changes.find((c) => c.from === from && c.to === to);
        if (same) same.trait += `, ${name}`;
        else out.changes.push({ trait: name, from, to });
    }
    for (const n of descendants(after, edited.id)) {
        const now = resolveTraits(after, n.id);
        const changed = changedKeys(resolveTraits(before, n.id), now);
        if (changed.length) out.varieties.push({ name: n.name, text: describe(now, changed) });
        const own = keys.filter((k) => ownValue(n.ownTraits, k) !== undefined);
        if (own.length) out.kept.push({ name: n.name, text: describe(now, own) });
    }
    for (const r of recipes) {
        const at = (tree: Map<number, ITraitNode>) =>
            r.items.map((i) => ({
                ...i,
                traits: tree.has(i.ingredientId) ? resolveTraits(tree, i.ingredientId) : i.traits,
            }));
        const text = recipeChange(at(before), at(after));
        if (text) out.recipes.push({ name: r.name, text });
    }
    return out;
}

/** The change goes further than the ingredient itself. */
export const reachesFurther = (i: IImpact) => i.varieties.length > 0 || i.recipes.length > 0;
