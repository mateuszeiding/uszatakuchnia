const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

const pad = (n: number) => String(n).padStart(2, '0');

/** "dziś", "wczoraj", "27.11", or "27.11.2025" for another year (local time). */
export function ideaDate(iso: string, now = new Date()): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    if (sameDay(d, now)) return 'dziś';
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (sameDay(d, y)) return 'wczoraj';
    const dm = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
    return d.getFullYear() === now.getFullYear() ? dm : `${dm}.${d.getFullYear()}`;
}

/** The first non-empty line of the notes (the list shows only it). */
export const firstLine = (notes: string) =>
    notes
        .split('\n')
        .map((l) => l.trim())
        .find(Boolean) ?? '';

/** "1 do zrobienia" — the same for every count, so no plural forms. */
export const todoCount = (n: number) => `${n} do zrobienia`;
