import { isAxiosError } from 'axios';

import { fetchIdea, patchIdea } from './fetch';

// Notes not yet saved wait in localStorage (IdeaNotes). A backup is replayed only over the notes it was typed on:
// the server notes it started from (base) or a text this edit already sent (sent) that may have landed without an
// answer. Any other server text means the notes changed elsewhere, and the backup must not overwrite them.
// On sign-out the backups are sent first and then removed, so nothing is lost and no private text stays behind.

export const NOTES_KEY_PREFIX = 'uk:idea-notes:';

export const notesKey = (id: number) => `${NOTES_KEY_PREFIX}${id}`;

export interface INotesBackup {
    text: string;
    base: string;
    sent: string[];
    at: number;
}

export function readBackup(key: string): INotesBackup | null {
    try {
        const b = JSON.parse(localStorage.getItem(key) ?? '') as Partial<INotesBackup>;
        if (typeof b.text !== 'string' || typeof b.base !== 'string') return null;
        return {
            text: b.text,
            base: b.base,
            sent: Array.isArray(b.sent) ? b.sent : [],
            at: b.at ?? 0,
        };
    } catch {
        return null;
    }
}

export function writeBackup(key: string, b: INotesBackup) {
    try {
        localStorage.setItem(key, JSON.stringify(b));
    } catch {
        /* private window: the field itself still holds the text */
    }
}

export function removeBackup(key: string) {
    try {
        localStorage.removeItem(key);
    } catch {
        /* nothing to clean */
    }
}

/** The server notes are ones this edit was typed over or already sent, so the backup is newer than them. */
export const typedOver = (b: INotesBackup, serverNotes: string) =>
    serverNotes === b.base || b.sent.includes(serverNotes);

/** A backup over notes that changed elsewhere waits here until the owner inserts or drops it. */
export const otherKey = (id: number) => `${notesKey(id)}:inna`;

/**
 * Opening the editor: `load` is a backup to put back on its own (typed over these server notes); `other` is a
 * backup over notes changed elsewhere, offered to the owner and never applied by itself.
 */
export function planRestore(
    b: INotesBackup | null,
    waiting: INotesBackup | null,
    serverNotes: string
): { load: string | null; other: INotesBackup | null } {
    if (b && b.text !== serverNotes) {
        if (typedOver(b, serverNotes)) return { load: b.text, other: pick(waiting, serverNotes) };
        return { load: null, other: b };
    }
    return { load: null, other: pick(waiting, serverNotes) };
}

const pick = (w: INotesBackup | null, serverNotes: string) =>
    w && w.text !== serverNotes ? w : null;

function backupKeys(): string[] {
    try {
        return Object.keys(localStorage).filter((k) => k.startsWith(NOTES_KEY_PREFIX));
    } catch {
        return [];
    }
}

/**
 * Saves every waiting backup whose idea still has the notes it was typed over, and removes the ones that made it
 * (or whose idea is gone: 404, or already holds the text). Returns how many could not be saved; those stay in place.
 */
export async function flushNoteBackups(): Promise<number> {
    let failed = 0;
    for (const key of backupKeys()) {
        // "12" or "12:inna" (a copy over notes changed elsewhere: never replayed, so it counts as unsaved)
        const id = Number.parseInt(key.slice(NOTES_KEY_PREFIX.length), 10);
        const b = readBackup(key);
        if (!id || !b) {
            removeBackup(key);
            continue;
        }
        try {
            const server = await fetchIdea(id);
            if (server.notes === b.text) {
                removeBackup(key);
                continue;
            }
            if (key.endsWith(':inna') || !typedOver(b, server.notes)) {
                failed++; // changed elsewhere: the owner decides on sign-out
                continue;
            }
            await patchIdea(id, { notes: b.text });
            removeBackup(key);
        } catch (e) {
            if (isAxiosError(e) && e.response?.status === 404) removeBackup(key);
            else failed++;
        }
    }
    return failed;
}

/** Removes every backup (sign-out after the owner chose to drop what could not be saved). */
export function clearNoteBackups() {
    for (const key of backupKeys()) removeBackup(key);
}
