import { describe, expect, it } from 'vitest';

import { type IPiece, type IPieceSize, pieces, piecesText, shownGrams } from '../pieces';
import { buildShopping, itemPieces } from '../shoppingList';
import { chosenSub, partPieces, type SubsMap, variantParts } from '../substitutes';

import {
    type IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';

const size = (
    forms: IPieceSize['forms'],
    gramsMin: number,
    gramsMax: number,
    isDefault = false
): IPieceSize => ({ forms, gramsMin, gramsMax, isDefault });

const cebula: IPiece = {
    gramsMin: 100,
    gramsMax: 150,
    sizes: [
        size(['mała', 'małe', 'małych'], 60, 100),
        size(['średnia', 'średnie', 'średnich'], 100, 150, true),
        size(['duża', 'duże', 'dużych'], 150, 250),
    ],
};
const plain = (gramsMin: number, gramsMax: number): IPiece => ({ gramsMin, gramsMax, sizes: [] });
const kapusta = plain(800, 1500);
const pakchoi = plain(150, 250);
const marchew = plain(60, 100);

const page = (g: number, p: IPiece | null, max?: number) => piecesText(pieces(p, 'page', g, max));
const shop = (g: number, p: IPiece | null, max?: number) => piecesText(pieces(p, 'shop', g, max));

describe('pieces — tabela przykładów z designu', () => {
    it.each([
        ['cebula', cebula, 40, 'ok. 0,25–0,5 sztuki', 'ok. 1 sztuka'],
        ['cebula', cebula, 55, 'ok. 0,25–0,5 sztuki', 'ok. 1 sztuka'],
        ['cebula', cebula, 75, 'ok. 1 mała', 'ok. 1 mała'],
        ['cebula', cebula, 120, 'ok. 1 średnia', 'ok. 1 średnia'],
        ['cebula', cebula, 150, 'ok. 1 średnia', 'ok. 1 średnia'],
        ['cebula', cebula, 200, 'ok. 2 średnie', 'ok. 2 średnie'],
        ['cebula', cebula, 225, 'ok. 2 średnie', 'ok. 2 średnie'],
        ['cebula', cebula, 400, 'ok. 3 średnie', 'ok. 3 średnie'],
        ['cebula', cebula, 600, 'ok. 5 średnich', 'ok. 5 średnich'],
        ['kapusta pekińska', kapusta, 150, '', 'ok. 1 sztuka'],
        ['kapusta pekińska', kapusta, 400, 'ok. 0,25–0,5 sztuki', 'ok. 1 sztuka'],
        ['kapusta pekińska', kapusta, 800, 'ok. 0,5–1 sztuka', 'ok. 1 sztuka'],
        ['kapusta pekińska', kapusta, 2000, 'ok. 1,5–2,5 sztuki', 'ok. 3 sztuki'],
        ['pak choi', pakchoi, 150, 'ok. 0,5–1 sztuka', 'ok. 1 sztuka'],
        ['pak choi', pakchoi, 300, 'ok. 1–2 sztuki', 'ok. 2 sztuki'],
        ['marchew', marchew, 20, 'ok. 0,25 sztuki', 'ok. 1 sztuka'],
    ])('%s %# — %d g', (_n, piece, g, onPage, inShop) => {
        expect(page(g, piece)).toBe(onPage);
        expect(shop(g, piece)).toBe(inShop);
    });
});

describe('pieces — reguła', () => {
    it('bez przelicznika na sztuki, bez ilości albo z wagą 0 — brak dopisku', () => {
        expect(pieces(null, 'page', 400)).toBeNull();
        expect(pieces(null, 'shop', 400)).toBeNull();
        expect(pieces(cebula, 'shop', 0)).toBeNull();
        expect(pieces(plain(0, 100), 'page', 400)).toBeNull();
    });

    it('po domyślnym rozmiary idą w kolejności z panelu', () => {
        const p = (sizes: IPieceSize[]) => ({ ...cebula, sizes });
        const a = size(['mała', 'małe', 'małych'], 60, 100);
        const b = size(['młoda', 'młode', 'młodych'], 50, 90);
        const def = size(['średnia', 'średnie', 'średnich'], 100, 150, true);
        expect(page(75, p([a, b, def]))).toBe('ok. 1 mała');
        expect(page(75, p([b, a, def]))).toBe('ok. 1 młoda');
    });

    it('odmiana: 5+ i 12–14 → trzecia forma, 22 → druga', () => {
        expect(page(12 * 125, cebula)).toBe('ok. 12 średnich');
        expect(page(22 * 125, cebula)).toBe('ok. 22 średnie');
        expect(page(500, marchew)).toBe('ok. 5–8 sztuk');
    });

    it('wagi z ułamkiem nie gubią trafienia na granicy (3 × 0,1 g)', () => {
        const p = {
            ...plain(0.1, 0.2),
            sizes: [size(['mała', 'małe', 'małych'], 0.1, 0.1, true)],
        };
        expect(page(0.3, p)).toBe('ok. 3 małe');
    });

    it('zakres gramów: jeden rozmiar dla obu końców, inaczej zakres z przelicznika; w sklepie górny koniec', () => {
        expect(page(100, cebula, 150)).toBe('ok. 1 średnia');
        expect(page(200, cebula, 400)).toBe('ok. 2–3 średnie');
        expect(page(40, cebula, 75)).toBe('ok. 0,25–0,75 sztuki');
        expect(page(300, kapusta, 400)).toBe('ok. 0,25–0,5 sztuki');
        expect(shop(200, cebula, 400)).toBe('ok. 3 średnie');
        expect(shop(400, kapusta, 1000)).toBe('ok. 2 sztuki');
    });
});

describe('shownGrams — ta sama liczba, którą widać', () => {
    it('zaokrągla jak ilość na stronie, kg → g, inne jednostki → null', () => {
        expect(shownGrams(83, 'g')).toBe(85);
        expect(shownGrams(1.27, 'kg')).toBe(1300);
        expect(shownGrams(2.3, 'kg')).toBe(2300);
        expect(shownGrams(2, 'sztuka')).toBeNull();
        expect(shownGrams(200, 'ml')).toBeNull();
    });
});

// ─── recipe rows ───
const G = 1;
const KG = 2;
const SZT = 3;
const units: IUnit[] = [
    { id: G, name: 'g', noQty: false },
    { id: KG, name: 'kg', noQty: false },
    { id: SZT, name: 'sztuka', forms: ['sztuka', 'sztuki', 'sztuk'], noQty: false },
];
const sub = (x: Partial<IRecipeSubstitute>): IRecipeSubstitute => ({
    ingredientId: 21,
    name: 'Pak choi',
    mix: false,
    quantity: '300',
    unitId: G,
    unit: 'g',
    allergens: [],
    ingredientType: { code: 'VEGETABLE', label: 'warzywa' },
    skipShopping: false,
    gramsPerUnit: null,
    piece: pakchoi,
    hasNutrition: true,
    nutrition: null,
    ...x,
});
let so = 0;
const row = (
    ingredientId: number,
    name: string,
    quantity: string | null,
    unitId: number,
    piece: IPiece | null,
    x: Partial<RecipeIngredientDto> = {}
) =>
    new RecipeIngredientDto({
        sortOrder: ++so,
        ingredientId,
        ingredientName: name,
        quantity,
        unitId,
        unit: units.find((u) => u.id === unitId)!.name,
        piece,
        ...x,
    });
const texts = (ing: RecipeIngredientDto, ratio: number, subs: SubsMap = {}) =>
    variantParts(ing, chosenSub(ing, subs)).map((p) => piecesText(partPieces(p, units, ratio)));

describe('partPieces — wiersz przepisu', () => {
    const cabbage = row(20, 'Kapusta pekińska', '400', G, kapusta, {
        substitutes: [sub({}), sub({ mix: true })],
    });
    const swap = (mix: boolean): SubsMap => ({
        [cabbage.sortOrder]: { ingredientId: 21, mix },
    });

    it('skaluje się z porcjami: 3 → 6', () => {
        expect(texts(row(1, 'Cebula', '75', G, cebula), 1)).toEqual(['ok. 1 mała']);
        expect(texts(row(1, 'Cebula', '75', G, cebula), 2)).toEqual(['ok. 1 średnia']);
        expect(texts(row(1, 'Cebula', '150', G, cebula), 2)).toEqual(['ok. 2 średnie']);
        expect(texts(cabbage, 1)).toEqual(['ok. 0,25–0,5 sztuki']);
        expect(texts(cabbage, 2)).toEqual(['ok. 0,5–1 sztuka']);
    });

    it('zamiennik liczy się swoim przelicznikiem, pół na pół — każda część osobno', () => {
        expect(texts(cabbage, 1, swap(false))).toEqual(['ok. 1–2 sztuki']);
        // 200 g cabbage (0,13–0,25) and 150 g pak choi
        expect(texts(cabbage, 1, swap(true))).toEqual(['ok. 0,25 sztuki', 'ok. 0,5–1 sztuka']);
    });

    it('kg jak g; sztuki, brak ilości i brak przelicznika — bez dopisku', () => {
        expect(texts(row(20, 'Kapusta', '2', KG, kapusta), 1)).toEqual(['ok. 1,5–2,5 sztuki']);
        expect(texts(row(3, 'Marchew', '1', SZT, marchew), 1)).toEqual(['']);
        expect(texts(row(3, 'Marchew', null, G, marchew), 1)).toEqual(['']);
        expect(texts(row(4, 'Imbir', '20', G, null), 1)).toEqual(['']);
    });

    it('starsze API bez pola piece = brak dopisku', () => {
        const old = new RecipeIngredientDto({ quantity: '75', unitId: G, unit: 'g' });
        expect(texts(old, 1)).toEqual(['']);
    });
});

describe('itemPieces — lista zakupów', () => {
    const hint = (lines: RecipeIngredientDto[], ratio = 1) =>
        piecesText(itemPieces(buildShopping(lines, units, ratio)[0]!));

    it('liczy z sumy, w górę do całych sztuk', () => {
        const onions = [row(1, 'Cebula', '150', G, cebula), row(1, 'Cebula', '75', G, cebula)];
        expect(hint(onions)).toBe('ok. 2 średnie');
        expect(hint([row(20, 'Kapusta', '400', G, kapusta)])).toBe('ok. 1 sztuka');
        expect(hint([row(20, 'Kapusta', '400', G, kapusta)], 0.25)).toBe('ok. 1 sztuka');
    });

    it('g i kg razem', () => {
        const lines = [
            row(20, 'Kapusta', '1', KG, kapusta),
            row(20, 'Kapusta', '1000', G, kapusta),
        ];
        expect(hint(lines)).toBe('ok. 3 sztuki');
    });

    it('suma z inną jednostką („1 sztuka + 75 g”) — bez dopisku', () => {
        const lines = [row(1, 'Cebula', '1', SZT, cebula), row(1, 'Cebula', '75', G, cebula)];
        expect(hint(lines)).toBe('');
        expect(hint([row(1, 'Cebula', '1', SZT, cebula)])).toBe('');
        expect(hint([row(1, 'Cebula', null, G, cebula)])).toBe('');
    });
});
