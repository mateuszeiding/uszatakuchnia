import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
});
const load = async () => (await import('../useMiseSwitch')).useMiseSwitch();
beforeEach(() => {
    store.clear();
    vi.resetModules();
});

describe('the Mise en place switch', () => {
    it('is on without a record', async () => {
        expect((await load()).miseOn.value).toBe(true);
    });

    it('ignores the choice made for the earlier list', async () => {
        store.set('uk:mise', '0');
        expect((await load()).miseOn.value).toBe(true);
    });

    it('stays off after a conscious choice, and on again after turning it back on', async () => {
        (await load()).setMise(false);
        expect(store.get('uk:mise-plan')).toBe('0');
        vi.resetModules();
        const again = await load();
        expect(again.miseOn.value).toBe(false);
        again.setMise(true);
        vi.resetModules();
        expect((await load()).miseOn.value).toBe(true);
    });
});
