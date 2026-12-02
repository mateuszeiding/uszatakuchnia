import { describe, expect, it } from 'vitest';

import { serialQueue } from '../serialQueue';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('serialQueue', () => {
    it('applies answers in the order the saves were made, even when the first answer is slower', async () => {
        const run = serialQueue();
        let shown = '';
        // title A is saved before title B, but the request for A takes longer
        const a = run(async () => {
            await wait(30);
            shown = 'A';
        });
        const b = run(async () => {
            await wait(1);
            shown = 'B';
        });
        await Promise.all([a, b]);
        expect(shown).toBe('B');
    });

    it('a failed task does not block the next one', async () => {
        const run = serialQueue();
        const failed = run(() => Promise.reject(new Error('offline')));
        await expect(failed).rejects.toThrow('offline');
        await expect(run(() => Promise.resolve(2))).resolves.toBe(2);
    });
});
