import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { useCookingProgress } from '../useCookingProgress';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
});
beforeEach(() => store.clear());

describe('mise en place in the cooking progress', () => {
    it('ticks are saved by item key, with the recipe progress', async () => {
        useCookingProgress(1, 4).toggleMise('a1');
        await nextTick();
        const again = useCookingProgress(1, 4);
        expect(again.progress.value.mise).toEqual(['a1']);
        again.toggleMise('a1');
        expect(again.progress.value.mise).toEqual([]);
    });

    it('"Odznacz wszystko" and "Cofnij" cover them', () => {
        const p = useCookingProgress(1, 4);
        p.toggleMise('a1');
        expect(p.hasChecks.value).toBe(true);
        const snap = p.uncheckAll();
        expect(p.progress.value.mise).toEqual([]);
        expect(p.hasChecks.value).toBe(false);
        p.restoreChecks(snap);
        expect(p.progress.value.mise).toEqual(['a1']);
    });

    it('progress saved before the feature loads without ticks', () => {
        store.set('uk:progress:1', JSON.stringify({ ing: [2], steps: [1], servings: 6, subs: {} }));
        const p = useCookingProgress(1, 4);
        expect(p.progress.value).toMatchObject({ ing: [2], steps: [1], servings: 6, mise: [] });
    });

    it('drops ticks of items the author has removed', () => {
        const p = useCookingProgress(1, 4);
        p.toggleMise('a1');
        p.toggleMise('gone');
        p.keepMise(['a1', 'b2']);
        expect(p.progress.value.mise).toEqual(['a1']);
    });
});
