import { describe, expect, it } from 'vitest';

import {
    addSizeRow,
    formFromIngredient,
    type IIngredientForm,
    mapServerErrors,
    newConvRow,
    pieceFromForm,
    removeSizeRow,
    setDefaultSize,
    toPayload,
    validateForm,
} from '../ingredientForm';

import { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import { IngredientType } from '@/shared/enums/IngredientType';

const SZT = 5;
const PLASTER = 6;
const onion = () =>
    formFromIngredient(
        new IngredientDto({
            name: 'Cebula',
            type: { code: IngredientType.OTHER, name: '' },
            conversions: [
                { unitId: SZT, unitName: 'sztuka', gramsMin: 100, gramsMax: 150, inherited: false },
            ],
            pieceSizes: [
                {
                    forms: ['mała', 'małe', 'małych'],
                    gramsMin: 60,
                    gramsMax: 100,
                    isDefault: false,
                },
                {
                    forms: ['średnia', 'średnie', 'średnich'],
                    gramsMin: 100.5,
                    gramsMax: 150,
                    isDefault: true,
                },
            ],
        })
    );
const defaults = (f: IIngredientForm) => f.pieceSizes.map((s) => s.isDefault);

describe('rozmiary sztuk w formularzu składnika', () => {
    it('wczytuje i zapisuje w kolejności, z przecinkiem dziesiętnym', () => {
        const f = onion();
        expect(f.pieceSizes[1]!.min).toBe('100,5');
        f.pieceSizes[0]!.forms[1] = ' małe ';
        expect(toPayload(f, SZT).pieceSizes).toEqual([
            { forms: ['mała', 'małe', 'małych'], gramsMin: 60, gramsMax: 100, isDefault: false },
            {
                forms: ['średnia', 'średnie', 'średnich'],
                gramsMin: 100.5,
                gramsMax: 150,
                isDefault: true,
            },
        ]);
    });

    it('pierwszy dodany jest domyślny, kolejne nie', () => {
        const f = formFromIngredient();
        f.pieceSizes = addSizeRow(addSizeRow(f.pieceSizes));
        expect(defaults(f)).toEqual([true, false]);
    });

    it('po usunięciu domyślnego domyślny staje się pierwszy z listy', () => {
        const f = onion();
        f.pieceSizes = addSizeRow(f.pieceSizes);
        f.pieceSizes = removeSizeRow(f.pieceSizes, f.pieceSizes[1]!.id);
        expect(defaults(f)).toEqual([true, false]);
        f.pieceSizes = removeSizeRow(f.pieceSizes, f.pieceSizes[1]!.id);
        expect(defaults(f)).toEqual([true]);
    });

    it('domyślny jest zawsze jeden', () => {
        const f = onion();
        setDefaultSize(f.pieceSizes, f.pieceSizes[0]!.id);
        expect(defaults(f)).toEqual([true, false]);
    });

    it('walidacja: wszystkie formy i wagi, do ≥ od, bez powtórzeń', () => {
        const f = onion();
        expect(validateForm(f, SZT)).toEqual({});
        f.pieceSizes[0]!.forms[2] = ' ';
        f.pieceSizes[0]!.max = '';
        f.pieceSizes[1]!.min = '200';
        expect(Object.keys(validateForm(f, SZT)).sort()).toEqual([
            'pieceSizes[0].forms[2]',
            'pieceSizes[0].gramsMax',
            'pieceSizes[1].gramsMax',
        ]);
        const g = onion();
        g.pieceSizes[0]!.min = '0';
        g.pieceSizes[1]!.min = 'x';
        g.pieceSizes[1]!.forms[0] = 'MAŁA';
        expect(Object.keys(validateForm(g, SZT)).sort()).toEqual([
            'pieceSizes[0].gramsMin',
            'pieceSizes[1].forms[0]',
            'pieceSizes[1].gramsMin',
        ]);
    });

    it('bez wiersza „sztuka” rozmiarów z bazy nie widać: nie walidujemy ich i nie ruszamy', () => {
        const f = onion();
        f.conversions = [{ ...newConvRow(PLASTER), min: '15' }];
        f.pieceSizes[0]!.min = '';
        expect(validateForm(f, SZT)).toEqual({});
        expect(toPayload(f, SZT)).not.toHaveProperty('pieceSizes');
    });

    it('usunięte rozmiary → pusta lista (API je kasuje)', () => {
        const f = onion();
        f.pieceSizes = [];
        expect(toPayload(f, SZT).pieceSizes).toEqual([]);
        f.conversions = [];
        expect(toPayload(f, SZT).pieceSizes).toEqual([]);
    });

    it('podgląd liczy z wpisanych wartości i pomija niedokończone rozmiary', () => {
        const f = onion();
        f.pieceSizes = addSizeRow(f.pieceSizes);
        expect(pieceFromForm(f.conversions[0]!, f.pieceSizes)).toMatchObject({
            gramsMin: 100,
            gramsMax: 150,
            sizes: [{ gramsMin: 60 }, { gramsMin: 100.5, isDefault: true }],
        });
        expect(pieceFromForm({ min: '80', max: '' }, [])).toEqual({
            gramsMin: 80,
            gramsMax: 80,
            sizes: [],
        });
        expect(pieceFromForm({ min: '', max: '' }, f.pieceSizes)).toBeNull();
    });

    it('błędy 422 trafiają do tych samych pól', () => {
        const errs = mapServerErrors([
            { field: 'pieceSizes[1].gramsMax', message: 'a' },
            { field: 'pieceSizes[0].forms[0]', message: 'b' },
            { field: 'pieceSizes', message: 'c' },
            { field: 'conversions[0].gramsMin', message: 'd' },
        ]);
        expect(errs).toEqual({
            'pieceSizes[1].gramsMax': 'a',
            'pieceSizes[0].forms[0]': 'b',
            pieceSizes: 'c',
            'conversions[0]': 'd',
        });
    });
});
