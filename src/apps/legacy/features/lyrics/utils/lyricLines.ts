/** A lyric line's start, in ticks, as the server sends it. */
interface TimedLyric {
    Start?: number | null;
}

/**
 * The line being sung (or read) at `time`: the last line whose start is at or before it, or -1 before the first
 * line. Binary search, so a book-sized list (thousands of lines) costs a few steps on every time update.
 * Lines are in start order, as the server sends them.
 */
export function lyricIndexAt(time: number, lyrics: readonly TimedLyric[]): number {
    let low = 0;
    let high = lyrics.length - 1;
    let found = -1;
    while (low <= high) {
        const middle = (low + high) >> 1;
        if ((lyrics[middle].Start ?? 0) <= time) {
            found = middle;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }
    return found;
}

/** An inclusive span of line indexes. */
export interface LineRange {
    from: number;
    to: number;
}

/**
 * The lines whose past / current / future state differs between the previous current line and the new one, or
 * null when none does. `previous` undefined means nothing is painted yet: every line. -1 means before the first line.
 */
export function changedLineRange(previous: number | undefined, current: number, lineCount: number): LineRange | null {
    if (lineCount === 0) return null;
    if (previous === undefined) return { from: 0, to: lineCount - 1 };
    if (previous === current) return null;
    return {
        from: Math.max(0, Math.min(previous, current)),
        to: Math.min(lineCount - 1, Math.max(previous, current))
    };
}
