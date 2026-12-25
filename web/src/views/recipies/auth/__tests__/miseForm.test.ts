import { describe, expect, it, vi } from 'vitest';

// as in recipeForm.test.ts: createAuth needs a browser at import time
vi.mock('@/auth/createAuth', () => ({
    auth0: {},
    isOwner: { value: false },
    accessToken: () => Promise.resolve(null),
}));

import { blankMise, miseIssues, stepExcerpt } from '../miseForm';
import {
    blankIng,
    blankStep,
    fromRecipe,
    type IRecipeForm,
    newForm,
    toRequest,
    validate,
} from '../recipeForm';

import { RecipeDto } from '@/data/dtos/recipe/RecipeDto';

function form(...steps: string[]): IRecipeForm {
    const f = newForm();
    f.stepGroups[0]!.items = steps.map((text) => ({ ...blankStep(), text }));
    f.ingGroups[0]!.items = [{ ...blankIng(), key: 'cebula', ingredientId: 1, name: 'cebula' }];
    return f;
}
const stepId = (f: IRecipeForm, n: number) => f.stepGroups[0]!.items[n - 1]!.id;
const add = (f: IRecipeForm, text: string, before: number | null = null) => {
    const row = { ...blankMise(), text, before };
    f.mise.push(row);
    return row;
};
const kinds = (f: IRecipeForm) => miseIssues(f).map((i) => i.map((x) => x.kind));

describe('mise en place w formularzu', () => {
    it('fromRecipe → toRequest keeps keys, texts and moments', () => {
        const mise = [
            { key: 'a1', text: 'Cebulę {{ing:cebula}} pokrój', beforeStep: null },
            { key: 'b2', text: 'Jajka rozbij', beforeStep: 2 },
        ];
        const r = new RecipeDto({
            name: 'x',
            steps: [
                { stepNo: 1, section: 'A', text: 'a' },
                { stepNo: 2, section: 'B', text: 'b' },
            ],
            mise,
        } as unknown as Partial<RecipeDto>);
        expect(toRequest(fromRecipe(r), 'draft').mise).toEqual(mise);
    });

    it('the moment follows its step when steps are reordered or a blank one is skipped', () => {
        const f = form('a', '', 'c');
        add(f, 'x', stepId(f, 3));
        expect(toRequest(f, 'draft').mise![0]!.beforeStep).toBe(2);
        f.stepGroups[0]!.items.reverse();
        expect(toRequest(f, 'draft').mise![0]!.beforeStep).toBe(1);
    });

    it('blank rows are skipped and never an error', () => {
        const f = form('a');
        add(f, '  ', 999);
        expect(toRequest(f, 'draft').mise).toEqual([]);
        expect(validate(f, undefined).errors.mise).toBeUndefined();
    });

    it('a removed step: 0 in a draft, and after reloading the draft it is still broken', () => {
        const f = form('a', 'b');
        add(f, 'x', stepId(f, 2));
        f.stepGroups[0]!.items.pop();
        expect(toRequest(f, 'draft').mise![0]!.beforeStep).toBe(0);
        expect(kinds(f)).toEqual([['step']]);
        const again = fromRecipe(
            new RecipeDto({
                steps: [{ stepNo: 1, text: 'a' }],
                mise: [{ key: 'k', text: 'x', beforeStep: 0 }],
            } as unknown as Partial<RecipeDto>)
        );
        expect(kinds(again)).toEqual([['step']]);
    });

    it('a step left without text is not a step', () => {
        const f = form('a', 'b');
        add(f, 'x', stepId(f, 2));
        f.stepGroups[0]!.items[1]!.text = ' ';
        expect(kinds(f)).toEqual([['blank-step']]);
    });

    it('a removed ingredient and a removed step block publishing', () => {
        const f = form('a');
        add(f, 'Por {{ing:por}} pokrój');
        add(f, 'x', 999);
        add(f, 'Cebulę {{ing:cebula}} pokrój');
        expect(kinds(f)).toEqual([['ing'], ['step'], []]);
        const v = validate(f, undefined);
        expect(v.errors.mise).toBe(
            'Nie można opublikować: popraw 2 przygotowania w sekcji Mise en place. Szkic zapiszesz bez tego.'
        );
        expect(v.miseBlocksDraft).toBe(false);
    });

    it('raw text over the API limit blocks a draft too', () => {
        const f = form('a');
        add(f, 'ą'.repeat(501));
        expect(kinds(f)).toEqual([['long']]);
        expect(validate(f, undefined)).toMatchObject({
            errors: { mise: 'Skróć 1 przygotowanie: najwyżej 500 znaków.' },
            miseBlocksDraft: true,
        });
        f.mise[0]!.text = 'ą'.repeat(500);
        expect(kinds(f)).toEqual([[]]);
    });

    it('stepExcerpt: refs dropped, terms as words, cut at a word', () => {
        expect(stepExcerpt('Dodaj cukinię {{ing:cu}} i sos.')).toBe('Dodaj cukinię i sos.');
        expect(stepExcerpt('{{term:5|Zeszklij}} cebulę na tym samym tłuszczu, aż zmięknie')).toBe(
            'Zeszklij cebulę na tym samym…'
        );
    });
});
