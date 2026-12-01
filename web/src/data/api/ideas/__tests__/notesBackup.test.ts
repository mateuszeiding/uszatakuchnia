import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const patchIdea = vi.fn();
const fetchIdea = vi.fn();
vi.mock('../fetch', () => ({
    patchIdea: (...a: unknown[]) => patchIdea(...a),
    fetchIdea: (...a: unknown[]) => fetchIdea(...a),
}));

import {
    clearNoteBackups,
    flushNoteBackups,
    notesKey,
    otherKey,
    planRestore,
    typedOver,
} from '../notesBackup';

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

const backup = (text: string, base: string, sent: string[] = []) =>
    JSON.stringify({ text, base, sent, at: 1 });
const notFound = () =>
    new AxiosError('nf', '404', undefined, undefined, { status: 404 } as AxiosResponse);

describe('typedOver', () => {
    it('the base or a text this edit already sent (saved without an answer)', () => {
        const b = { text: 'B', base: 'S', sent: ['A'], at: 1 };
        expect(typedOver(b, 'S')).toBe(true);
        expect(typedOver(b, 'A')).toBe(true);
        expect(typedOver(b, 'X')).toBe(false);
    });
});

describe('flushNoteBackups', () => {
    beforeEach(() => {
        patchIdea.mockReset();
        fetchIdea.mockReset();
    });

    it('sends backups typed over the server notes; drops those of deleted ideas and already saved ones', async () => {
        const s = fakeStorage();
        s[notesKey(1)] = backup('B', 'S', ['A']);
        s[notesKey(2)] = backup('b', 's');
        s[notesKey(3)] = backup('c', 's');
        s['theme'] = 'dark';
        fetchIdea
            .mockResolvedValueOnce({ notes: 'A' }) // 1: an earlier send landed → still ours
            .mockRejectedValueOnce(notFound()) // 2: idea gone
            .mockResolvedValueOnce({ notes: 'c' }); // 3: already saved
        patchIdea.mockResolvedValueOnce({});
        expect(await flushNoteBackups()).toBe(0);
        expect(patchIdea).toHaveBeenCalledTimes(1);
        expect(patchIdea).toHaveBeenCalledWith(1, { notes: 'B' });
        expect(Object.keys(s)).toEqual(['theme']);
    });

    it('notes changed elsewhere or a failed save: kept, counted, cleared only on request', async () => {
        const s = fakeStorage();
        s[notesKey(4)] = backup('mine', 'old');
        s[notesKey(5)] = backup('e', 'f');
        fetchIdea
            .mockResolvedValueOnce({ notes: 'newer elsewhere' })
            .mockResolvedValueOnce({ notes: 'f' });
        patchIdea.mockRejectedValueOnce(new Error('offline'));
        expect(await flushNoteBackups()).toBe(2);
        expect(patchIdea).toHaveBeenCalledTimes(1);
        expect(Object.keys(s).sort()).toEqual([notesKey(4), notesKey(5)]);
        clearNoteBackups();
        expect(Object.keys(s)).toEqual([]);
    });
});

describe('planRestore (opening the editor)', () => {
    const b = (text: string, base: string, sent: string[] = []) => ({ text, base, sent, at: 1 });
    it('a backup typed over these notes comes back on its own', () => {
        expect(planRestore(b('B', 'S', ['A']), null, 'A')).toEqual({ load: 'B', other: null });
    });
    it('a backup over notes changed elsewhere is offered, not applied', () => {
        const mine = b('mine', 'old');
        expect(planRestore(mine, null, 'newer elsewhere')).toEqual({ load: null, other: mine });
    });
    it('a waiting other version stays offered until it matches the server', () => {
        const w = b('mine', 'old');
        expect(planRestore(null, w, 'x')).toEqual({ load: null, other: w });
        expect(planRestore(null, w, 'mine')).toEqual({ load: null, other: null });
    });
    it('a backup equal to the server notes needs nothing', () => {
        expect(planRestore(b('S', 'S'), null, 'S')).toEqual({ load: null, other: null });
    });
});

describe('flushNoteBackups and the other version', () => {
    it('is never replayed on sign-out: counted as unsaved', async () => {
        patchIdea.mockReset();
        fetchIdea.mockReset();
        const s = fakeStorage();
        s[otherKey(7)] = backup('mine', 'S');
        fetchIdea.mockResolvedValueOnce({ notes: 'S' });
        expect(await flushNoteBackups()).toBe(1);
        expect(fetchIdea).toHaveBeenCalledWith(7);
        expect(patchIdea).not.toHaveBeenCalled();
        expect(s[otherKey(7)]).toBeTruthy();
    });
});
