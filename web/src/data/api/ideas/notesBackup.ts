import { isAxiosError } from 'axios';

import { patchIdea } from './fetch';

// Notes not yet saved wait in localStorage (IdeaNotes). On sign-out they are sent first and then removed, so nothing
// is lost and no private text stays in the browser.

export const NOTES_KEY_PREFIX = 'uk:idea-notes:';

export const notesKey = (id: number) => `${NOTES_KEY_PREFIX}${id}`;

function backupKeys(): string[] {
    try {
        return Object.keys(localStorage).filter((k) => k.startsWith(NOTES_KEY_PREFIX));
    } catch {
        return [];
    }
}

/**
 * Saves every waiting backup and removes the ones that made it (or whose idea is gone: 404).
 * Returns how many could not be saved; those stay in place.
 */
export async function flushNoteBackups(): Promise<number> {
    let failed = 0;
    for (const key of backupKeys()) {
        const id = Number(key.slice(NOTES_KEY_PREFIX.length));
        let text: string | undefined;
        try {
            text = (JSON.parse(localStorage.getItem(key) ?? '') as { text?: string }).text;
        } catch {
            text = undefined;
        }
        if (!id || typeof text !== 'string') {
            localStorage.removeItem(key);
            continue;
        }
        try {
            await patchIdea(id, { notes: text });
            localStorage.removeItem(key);
        } catch (e) {
            if (isAxiosError(e) && e.response?.status === 404) localStorage.removeItem(key);
            else failed++;
        }
    }
    return failed;
}

/** Removes every backup (sign-out after the owner chose to drop what could not be saved). */
export function clearNoteBackups() {
    for (const key of backupKeys()) localStorage.removeItem(key);
}
