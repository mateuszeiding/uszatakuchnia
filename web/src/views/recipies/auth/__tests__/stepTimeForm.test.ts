import { describe, expect, it, vi } from 'vitest';

// as in recipeForm.test.ts: createAuth needs a browser at import time
vi.mock('@/auth/createAuth', () => ({
    auth0: {},
    isOwner: { value: false },
    accessToken: () => Promise.resolve(null),
}));

import { blankStep, fromRecipe, newForm, toRequest, validate } from '../recipeForm';
import { stepTimeError, stepTimeFields, stepTimeOf } from '../stepTimeForm';

import { RecipeDto } from '@/data/dtos/recipe/RecipeDto';

const t = (timeFrom: string, timeTo = '', moment = false) => ({ timeFrom, timeTo, moment });

describe('step time in the form', () => {
    it('not given, a moment, a number and a range stay four different things', () => {
        for (const [min, max] of [
            [null, null],
            [0, null],
            [20, null],
            [20, 25],
            [0, 5],
        ] as const)
            expect(stepTimeOf(stepTimeFields(min, max))).toEqual({ timeMin: min, timeMax: max });
    });

    it('errors', () => {
        expect(stepTimeError(t(''))).toBeNull();
        expect(stepTimeError(t('20', '25'))).toBeNull();
        expect(stepTimeError(t('', '5'))).toBe('Podaj najpierw pierwszą liczbę.');
        expect(stepTimeError(t('1,5'))).toBe('Wpisz pełne minuty, np. 20.');
        expect(stepTimeError(t('-3'))).toBe('Wpisz pełne minuty, np. 20.');
        expect(stepTimeError(t('25', '20'))).toBe('Druga liczba nie może być mniejsza.');
        expect(stepTimeError(t('10081'))).toBe('Najwyżej 10080 minut (7 dni).');
        expect(stepTimeError(t('25', '20', true))).toBeNull();
    });

    it('the same number twice is one number; "chwila" wins over the fields', () => {
        expect(stepTimeOf(t('20', '20'))).toEqual({ timeMin: 20, timeMax: null });
        expect(stepTimeOf(t('20', '25', true))).toEqual({ timeMin: 0, timeMax: null });
    });

    it('goes through the whole form, and a wrong time blocks a draft too', () => {
        const steps = [
            { stepNo: 1, text: 'a', timeMin: 0, timeMax: null },
            { stepNo: 2, text: 'b', timeMin: null, timeMax: null },
            { stepNo: 3, text: 'c', timeMin: 20, timeMax: 25 },
        ];
        const f = fromRecipe(new RecipeDto({ steps } as unknown as Partial<RecipeDto>));
        expect(toRequest(f, 'draft').steps).toMatchObject(steps);
        f.stepGroups[0]!.items[2]!.timeTo = '5';
        const v = validate(f, undefined);
        expect(v.errors.steps).toBe('Krok 3: popraw czas. Druga liczba nie może być mniejsza.');
        expect(v.stepsBlockDraft).toBe(true);
    });

    it('a time at a step without text is not an error: the step is not saved', () => {
        const f = newForm();
        f.stepGroups[0]!.items = [
            { ...blankStep(), text: 'a' },
            { ...blankStep(), timeTo: '5' },
        ];
        expect(validate(f, undefined).stepsBlockDraft).toBe(false);
    });
});
