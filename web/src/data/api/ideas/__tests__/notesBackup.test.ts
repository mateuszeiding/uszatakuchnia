import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const patchIdea = vi.fn();
vi.mock('../fetch', () => ({ patchIdea: (...a: unknown[]) => patchIdea(...a) }));

import { clearNoteBackups, flushNoteBackups, notesKey } from '../notesBackup';

// node has no localStorage: a plain object with the same methods (Object.keys lists the stored keys)
function fakeStorage() {
    const store: Record<string, string> = {};
    Object.defineProperties(store, {
        getItem: { value: (k: string) => (k in store ? store[k] : null) },
        setItem: { value: (k: string, v: string) => (store[k] = v) },
        removeItem: { value: (k: string) => delete store[k] },
    });
    vi.stubGlobal('localStorage', store);
    return store;
}

const notFound = () =>
    new AxiosError('nf', '404', undefined, undefined, { status: 404 } as AxiosResponse);

describe('flushNoteBackups', () => {
    beforeEach(() => patchIdea.mockReset());

    it('sends each backup and removes the saved ones and those of deleted ideas', async () => {
        const s = fakeStorage();
        s[notesKey(1)] = JSON.stringify({ text: 'a', at: 1 });
        s[notesKey(2)] = JSON.stringify({ text: 'b', at: 1 });
        s['theme'] = 'dark';
        patchIdea.mockResolvedValueOnce({}).mockRejectedValueOnce(notFound());
        expect(await flushNoteBackups()).toBe(0);
        expect(patchIdea).toHaveBeenCalledWith(1, { notes: 'a' });
        expect(Object.keys(s)).toEqual(['theme']);
    });

    it('a failed save stays until the owner chooses to clear it', async () => {
        const s = fakeStorage();
        s[notesKey(3)] = JSON.stringify({ text: 'c', at: 1 });
        patchIdea.mockRejectedValueOnce(new Error('offline'));
        expect(await flushNoteBackups()).toBe(1);
        expect(s[notesKey(3)]).toBeTruthy();
        clearNoteBackups();
        expect(Object.keys(s)).toEqual([]);
    });
});
