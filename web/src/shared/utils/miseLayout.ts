// Tile sizes of the "Mise en place" plan. An amount and a word never break inside a tile, so the number of columns
// depends on the text and on the width of the card, not of the window (os-main.jsx: Plan).

import type { IMiseTile } from '@/shared/utils/mise';
import { isShort, type IWindow, windowLength } from '@/shared/utils/misePlan';

/** Text width in px, in the tile's fonts. */
export interface IMeasure {
    /** Tile padding and border, both sides. */
    pad: number;
    amount: (s: string) => number;
    name: (s: string) => number;
    how: (s: string) => number;
}

/** From this card width: four tiles in a row and windows side by side; below, as on a phone. */
export const WIDE_FROM = 480;
export const TILE_GAP = 7;
const WINDOW_GAP = 14;
const MIN_WINDOW_WIDTH = 200;
const LONE_WINDOW_WIDTH = 460;
/** The bar (16) and its gap (12), when windows stand one under another. */
export const TRACK_WIDTH = 28;
/** Height of the longest bar, when windows stand one under another. */
const LONGEST_BAR = 330;

/** Room for the box in the first line. */
const BOX = 22;

const longest = (text: string | null, width: (s: string) => number) =>
    Math.max(0, ...(text ?? '').split(/\s+/).map((w) => (w ? width(w) : 0)));

/** The narrowest tile in which no amount and no word breaks. */
export function tileNeed(t: IMiseTile, m: IMeasure): number {
    const amounts = t.parts.map((p) => (p.qty ? m.amount(p.qty) : 0));
    const amount = Math.max(0, ...amounts);
    const inFirstLine = t.wide || !amount ? BOX : 0;
    return Math.ceil(
        m.pad +
            Math.max(
                amount ? amount + (t.wide ? 0 : BOX) : 0,
                longest(t.name, m.name) + inFirstLine,
                longest(t.how, m.how),
                ...(t.wide ? t.parts.map((p) => longest(p.name, m.how)) : [])
            )
    );
}

const columnWidth = (width: number, cols: number) => (width - TILE_GAP * (cols - 1)) / cols;

const fits = (items: IMiseTile[], width: number, cols: number, m: IMeasure) =>
    items.every((t) => tileNeed(t, m) <= (t.wide ? width : columnWidth(width, cols)));

/** As many columns as fit, up to 4 in a wide card and 2 on a phone. */
export function tileColumns(items: IMiseTile[], width: number, wide: boolean, m: IMeasure): number {
    let cols = wide ? 4 : 2;
    while (cols > 1 && !fits(items, width, cols, m)) cols--;
    return cols;
}

/** Rows of a group; a wide tile takes a row of its own. */
export function tileRows(items: { wide: boolean }[], cols: number): number {
    let rows = 0;
    let free = 0;
    for (const t of items) {
        if (t.wide || !free) rows++;
        if (t.wide) free = 0;
        else free = (free || cols) - 1;
    }
    return rows;
}

export interface ISideBySide {
    /** Width of each window. */
    widths: number[];
    cols: number[];
    /** Width of a tile in each window; null = the whole column (a wide tile inside). */
    tiles: (number | null)[];
    /** Tile rows shared by all windows. */
    rows: number;
}

/**
 * Windows next to each other: at most two, each at least 200 px wide, and only when nothing breaks inside a tile.
 * null = one under another. A longer window has a longer bar, not wider tiles.
 */
export function sideBySide(
    windows: IWindow<IMiseTile>[],
    width: number,
    m: IMeasure
): ISideBySide | null {
    const n = windows.length;
    if (!n || n > 2 || width < WIDE_FROM) return null;
    const cols = windows.map((w) =>
        n === 1 || (windowLength(w) >= 20 && w.items.length > 2) ? 3 : 2
    );
    let widths = [Math.min(LONE_WINDOW_WIDTH, width)];
    if (n === 2) {
        const total = width - WINDOW_GAP;
        if (total < 2 * MIN_WINDOW_WIDTH) return null;
        const [a, b] = windows.map(windowLength) as [number, number];
        const share = (total * a) / (a + b || 1);
        // room for the widest tile in both windows, so that all tiles are equally wide; if there isn't, just 200 px
        const tile = Math.max(
            0,
            ...windows.flatMap((w) => w.items.filter((t) => !t.wide)).map((t) => tileNeed(t, m))
        );
        const equal = cols.map((c) => Math.max(MIN_WINDOW_WIDTH, c * tile + TILE_GAP * (c - 1)));
        const [minA, minB] =
            equal[0]! + equal[1]! <= total ? equal : [MIN_WINDOW_WIDTH, MIN_WINDOW_WIDTH];
        const first = Math.min(total - minB!, Math.max(minA!, share));
        widths = [first, total - first];
    }
    if (!windows.every((w, i) => fits(w.items, widths[i]!, cols[i]!, m))) return null;
    const column = widths.map((w, i) => columnWidth(w, cols[i]!));
    const narrowest = Math.min(...column);
    return {
        widths,
        cols,
        tiles: windows.map((w, i) =>
            w.items.some((t) => t.wide)
                ? null
                : Math.min(column[i]!, Math.max(narrowest, ...w.items.map((t) => tileNeed(t, m))))
        ),
        rows: Math.max(...windows.map((w, i) => tileRows(w.items, cols[i]!))),
    };
}

/** Pixels per minute when windows stand one under another: one scale, no bar shorter than its tiles if possible. */
export function stackedScale(windows: IWindow[], rows: number[], rowHeight: number): number {
    const shown = windows.map((w, i) => ({ w, rows: rows[i]! })).filter(({ w }) => !isShort(w));
    if (!shown.length) return 0;
    const need = Math.max(...shown.map((s) => (34 + s.rows * rowHeight) / windowLength(s.w)));
    return Math.min(need, LONGEST_BAR / Math.max(...shown.map((s) => windowLength(s.w))));
}
