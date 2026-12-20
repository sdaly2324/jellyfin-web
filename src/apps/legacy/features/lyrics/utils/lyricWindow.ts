import type { LineRange } from './lyricLines';

/**
 * The lyrics page builds only the lines around the current one, never a whole book's read-along: a 23-hour book has
 * ~22,000 lines, and building them all froze the LG TV (and took 12.8 s on a desktop). These functions say which
 * lines are on the page. All ranges are inclusive line indexes.
 */

/** Which side of the window to grow. */
export type WindowSide = 'before' | 'after';

/**
 * The lines to build around `current` (-1 = before the first line): `before` lines above it and `after` below,
 * stopping at the first and last lines. Null with no lines.
 */
export function windowAround(current: number, lineCount: number, before: number, after: number): LineRange | null {
    if (lineCount === 0) return null;
    const anchor = Math.max(0, current);
    return {
        from: Math.max(0, anchor - before),
        to: Math.min(lineCount - 1, anchor + after)
    };
}

/**
 * Whether the window must be rebuilt around the current line: the line is above the window, or within `lead` lines
 * of its end while more lines follow (playback would soon run off the page). Never when the window already reaches
 * the end of the book in that direction.
 */
export function isWindowBehind(window: LineRange, current: number, lineCount: number, lead: number): boolean {
    // Before the first line (-1) the page shows the first line's window.
    if (Math.max(0, current) < window.from) return true;
    const holdsLastLine = window.to >= lineCount - 1;
    return !holdsLastLine && current > window.to - lead;
}

/** The window grown by `chunk` lines on one side, stopping at the first and last lines. */
export function extendedWindow(window: LineRange, side: WindowSide, chunk: number, lineCount: number): LineRange {
    if (side === 'before') return { from: Math.max(0, window.from - chunk), to: window.to };
    return { from: window.from, to: Math.min(lineCount - 1, window.to + chunk) };
}

/** The part of `range` that is on the page, or null when none of it is. */
export function clippedRange(range: LineRange | null, window: LineRange | null): LineRange | null {
    if (!range || !window) return null;
    const from = Math.max(range.from, window.from);
    const to = Math.min(range.to, window.to);
    return from <= to ? { from, to } : null;
}
