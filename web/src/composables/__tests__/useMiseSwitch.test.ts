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
    it('is off without a record', async () => {
        expect((await load()).miseOn.value).toBe(false);
    });

    it('stays on after turning it on, and off again after turning it off', async () => {
        (await load()).setMise(true);
        expect(store.get('uk:mise-plan')).toBe('1');
        vi.resetModules();
        const again = await load();
        expect(again.miseOn.value).toBe(true);
        again.setMise(false);
        vi.resetModules();
        expect((await load()).miseOn.value).toBe(false);
    });
});
