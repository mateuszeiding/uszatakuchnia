// The one place that turns ingredient traits into allergens and diets of a dish. Stateless: a list of ingredients in,
// verdicts with reasons out. The recipe page, swaps, cooking, shopping, list filters and the admin panel all call it,
// so the same data can't give two answers. Missing data is always "nie wiadomo", never "nie zawiera".

import type { ITraits, OriginCode } from '@/data/dtos/ingredients/TraitsDto';

/** The 14 EU allergens in display order; the same list as db/entities/allergen.go (a test compares them). */
export const ALLERGENS: { code: string; label: string }[] = [
    { code: 'gluten', label: 'gluten' },
    { code: 'milk', label: 'mleko' },
    { code: 'eggs', label: 'jaja' },
    { code: 'fish', label: 'ryby' },
    { code: 'crustaceans', label: 'skorupiaki' },
    { code: 'molluscs', label: 'mięczaki' },
    { code: 'peanuts', label: 'orzeszki ziemne' },
    { code: 'nuts', label: 'orzechy' },
    { code: 'soy', label: 'soja' },
    { code: 'celery', label: 'seler' },
    { code: 'mustard', label: 'gorczyca' },
    { code: 'sesame', label: 'sezam' },
    { code: 'sulphites', label: 'siarczyny' },
    { code: 'lupin', label: 'łubin' },
];
const CODES = ALLERGENS.map((a) => a.code);

export const allergenLabel = (code: string) =>
    ALLERGENS.find((a) => a.code === code)?.label ?? code;
/** "mleko, soja" */
export const allergenNames = (codes: string[]) => codes.map(allergenLabel).join(', ');

export const ORIGINS: { code: OriginCode; label: string }[] = [
    { code: 'plant', label: 'roślinne' },
    { code: 'dairy', label: 'nabiał' },
    { code: 'eggs', label: 'jaja' },
    { code: 'meat', label: 'mięso' },
    { code: 'fish', label: 'ryby i owoce morza' },
    { code: 'honey', label: 'miód' },
];

/** Diets that follow from the ingredients; the codes are taxonomy_values.code. */
export type DietCode = 'vegetarian' | 'vegan' | 'gluten_free' | 'lactose_free';
export const DIETS: { code: DietCode; label: string }[] = [
    { code: 'vegetarian', label: 'wegetariańskie' },
    { code: 'vegan', label: 'wegańskie' },
    { code: 'gluten_free', label: 'bez glutenu' },
    { code: 'lactose_free', label: 'bez laktozy' },
];

export type Verdict = 'yes' | 'no' | 'unknown';
export const VERDICT_LABEL: Record<Verdict, string> = {
    yes: 'tak',
    no: 'nie',
    unknown: 'nie wiadomo',
};

/** One ingredient of a dish. */
export interface ITraitItem {
    name: string;
    optional: boolean;
    traits: ITraits;
}

// ─── Allergens ────────────────────────────────────────────────────────────────

/** A general ingredient ("ser") promises only what all its varieties keep: one that has the allergen makes it "may",
 *  one that isn't checked makes it "unknown". */
export function allergenState(t: ITraits, code: string): 'contains' | 'may' | 'no' | 'unknown' {
    const own = t.allergens[code] ?? 'unknown';
    if (own === 'contains' || own === 'may' || !t.varieties?.length) return own;
    const below = t.varieties.map((v) => v.traits.allergens[code] ?? 'unknown');
    if (below.some((s) => s === 'contains' || s === 'may')) return 'may';
    return own === 'unknown' || below.includes('unknown') ? 'unknown' : 'no';
}

const codesIn = (t: ITraits, state: string) => CODES.filter((c) => allergenState(t, c) === state);

export interface IDishAllergens {
    /** `optional`: only optional ingredients have it. */
    contains: { code: string; sources: string[]; optional: boolean }[];
    may: { name: string; codes: string[]; optional: boolean }[];
    /** codes null = nothing about the ingredient was checked. */
    unknown: { name: string; codes: string[] | null; optional: boolean }[];
}

/** Allergens of a dish. What it's sure to contain isn't repeated as "may" or "unknown"; one that only an optional
 *  ingredient has still is, since leaving that ingredient out doesn't remove the risk. */
export function dishAllergens(items: ITraitItem[]): IDishAllergens {
    const contains: IDishAllergens['contains'] = [];
    for (const code of CODES) {
        const from = items.filter((i) => allergenState(i.traits, code) === 'contains');
        if (from.length)
            contains.push({
                code,
                sources: [...new Set(from.map((i) => i.name))],
                optional: from.every((i) => i.optional),
            });
    }
    const sure = new Set(contains.filter((c) => !c.optional).map((c) => c.code));
    const may: IDishAllergens['may'] = [];
    const unknown: IDishAllergens['unknown'] = [];
    for (const { name, traits } of items) {
        const optional = alwaysOptional(items, name);
        const m = codesIn(traits, 'may').filter((c) => !sure.has(c));
        if (m.length && !may.some((x) => x.name === name)) may.push({ name, codes: m, optional });
        const u = codesIn(traits, 'unknown').filter((c) => !sure.has(c));
        if (u.length && !unknown.some((x) => x.name === name))
            unknown.push({ name, codes: nothingChecked(traits) ? null : u, optional });
    }
    return { contains, may, unknown };
}

/** An ingredient from several groups is optional only when it's optional in each of them. */
const alwaysOptional = (items: ITraitItem[], name: string) =>
    items.every((i) => i.name !== name || i.optional);

const nothingChecked = (t: ITraits) =>
    CODES.every((c) => ['contains', 'unknown'].includes(allergenState(t, c))) &&
    codesIn(t, 'unknown').length > 0;

/** Every ingredient is checked and has none of the 14: the only case for "nie znaleźliśmy żadnego".
 *  A draft without ingredients isn't that case. */
export const isClean = (items: ITraitItem[]) =>
    items.length > 0 && items.every((i) => CODES.every((c) => allergenState(i.traits, c) === 'no'));

/** Ingredients with the same allergens in one line. */
export function groupByCodes<T extends { name: string; codes: string[] | null }>(list: T[]) {
    const out: { codes: string[] | null; names: string[] }[] = [];
    for (const x of list) {
        const same = out.find((g) => String(g.codes) === String(x.codes));
        if (same) same.names.push(x.name);
        else out.push({ codes: x.codes, names: [x.name] });
    }
    return out;
}

/** Under a product on the shopping list, where the label is in hand; null = nothing to check. */
export function labelCheck(t: ITraits): string | null {
    const codes = CODES.filter((c) => ['may', 'unknown'].includes(allergenState(t, c)));
    if (!codes.length) return null;
    return `sprawdź etykietę: ${nothingChecked(t) ? 'brak danych o alergenach' : allergenNames(codes)}`;
}

// ─── Diets ────────────────────────────────────────────────────────────────────

type Judgement = [Verdict, string];
const YES: Judgement = ['yes', ''];

/** Animal allergens count too: "roślinne" with milk in it isn't vegan, whatever its origin says. */
function animal(t: ITraits, codes: string[]): Judgement {
    const having = (s: string) => codes.filter((c) => (t.allergens[c] ?? 'unknown') === s);
    if (having('contains').length) return ['no', allergenNames(having('contains'))];
    if (having('may').length) return ['unknown', `może zawierać: ${allergenNames(having('may'))}`];
    if (having('unknown').length)
        return ['unknown', `nie sprawdzone: ${allergenNames(having('unknown'))}`];
    return YES;
}

const RULES: Record<DietCode, (t: ITraits) => Judgement> = {
    vegetarian: (t) => {
        if (!t.origin) return ['unknown', 'nie wiemy, z czego jest'];
        if (t.origin.includes('meat')) return ['no', 'mięso'];
        if (t.origin.includes('fish')) return ['no', 'ryby i owoce morza'];
        if (t.origin.includes('dairy') && t.animalRennet === 'yes')
            return ['no', 'podpuszczka zwierzęca'];
        if (t.origin.includes('dairy') && t.animalRennet === 'unknown')
            return ['unknown', 'nie wiemy, jaka podpuszczka'];
        return animal(t, ['fish', 'crustaceans', 'molluscs']);
    },
    vegan: (t) => {
        if (t.origin?.includes('dairy'))
            return ['no', t.animalRennet === 'yes' ? 'nabiał, podpuszczka zwierzęca' : 'nabiał'];
        if (t.origin?.includes('eggs')) return ['no', 'jaja'];
        if (t.origin?.includes('honey')) return ['no', 'miód'];
        const veg = RULES.vegetarian(t);
        return veg[0] === 'yes' ? animal(t, ['milk', 'eggs']) : veg;
    },
    gluten_free: (t) =>
        ({
            contains: ['no', 'gluten'] as Judgement,
            may: ['unknown', 'może zawierać gluten'] as Judgement,
            unknown: ['unknown', 'brak danych o glutenie'] as Judgement,
            no: YES,
        })[t.allergens.gluten ?? 'unknown'],
    lactose_free: (t) =>
        ({
            yes: ['no', 'laktoza'] as Judgement,
            traces: ['no', 'śladowe ilości laktozy'] as Judgement,
            unknown: ['unknown', 'brak danych o laktozie'] as Judgement,
            no: YES,
        })[t.lactose],
};

/** One ingredient against one diet; the reason is empty for "yes". */
export function judge(t: ITraits, diet: DietCode): { verdict: Verdict; reason: string } {
    const [verdict, reason] = RULES[diet](t);
    if (verdict === 'yes') {
        const off = (t.varieties ?? []).filter((v) => RULES[diet](v.traits)[0] !== 'yes');
        if (off.length) {
            const more = off.length > 2 ? ` i ${off.length - 2} więcej` : '';
            const names = off.slice(0, 2).map((v) => v.name);
            return { verdict: 'unknown', reason: `zależy od odmiany: ${names.join(', ')}${more}` };
        }
    }
    return { verdict, reason };
}

export interface IDietResult {
    code: DietCode;
    label: string;
    verdict: Verdict;
    /** Ingredients that decided; empty for "yes". */
    why: { name: string; reason: string; optional: boolean }[];
}

/** One "no" is enough for "no"; without it one "unknown" makes "unknown". Optional ingredients count the same.
 *  A dish without ingredients promises nothing. */
export function dishDiets(items: ITraitItem[]): IDietResult[] {
    return DIETS.map(({ code, label }) => {
        const all = items.map((i) => ({ ...i, ...judge(i.traits, code) }));
        const has = (v: Verdict) => all.some((x) => x.verdict === v);
        const verdict = has('no') ? 'no' : has('unknown') || !all.length ? 'unknown' : 'yes';
        const why: IDietResult['why'] = [];
        if (verdict !== 'yes')
            for (const { name, reason, verdict: v } of all)
                if (v === verdict && !why.some((w) => w.name === name))
                    why.push({ name, reason, optional: alwaysOptional(items, name) });
        return { code, label, verdict, why };
    });
}

/** Codes of the diets a dish certainly meets: badges and list filters show only these. */
export const certainDiets = (items: ITraitItem[]): DietCode[] =>
    dishDiets(items)
        .filter((d) => d.verdict === 'yes')
        .map((d) => d.code);

/** "Pecorino Romano (podpuszczka zwierzęca, opcjonalny), … i 2 więcej" */
export function whyText(d: IDietResult, max = 3): string {
    const shown = d.why
        .slice(0, max)
        .map((w) => `${w.name} (${w.reason}${w.optional ? ', opcjonalny' : ''})`);
    const more = d.why.length > max ? ` i ${d.why.length - max} więcej` : '';
    return shown.join(', ') + more;
}

/** Shown wherever a recipe lists its allergens, also when the list is empty: entered data can be incomplete. */
export const ALLERGY_NOTICE =
    'Masz alergię? Sprawdź etykiety wszystkich składników. Ta lista może być niepełna.';
