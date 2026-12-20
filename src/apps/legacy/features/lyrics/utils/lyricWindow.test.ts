import { describe, expect, it } from 'vitest';

import { clippedRange, extendedWindow, isWindowBehind, windowAround } from './lyricWindow';

describe('windowAround', () => {
    it('is the lines before and after the current one', () => {
        expect(windowAround(500, 20000, 50, 150)).toEqual({ from: 450, to: 650 });
    });

    it('stops at the first line near the start of the book', () => {
        expect(windowAround(10, 20000, 50, 150)).toEqual({ from: 0, to: 160 });
    });

    it('starts at the first line before the first line is reached', () => {
        expect(windowAround(-1, 20000, 50, 150)).toEqual({ from: 0, to: 150 });
    });

    it('stops at the last line near the end of the book', () => {
        expect(windowAround(19990, 20000, 50, 150)).toEqual({ from: 19940, to: 19999 });
    });

    it('is every line of a song shorter than the window', () => {
        expect(windowAround(3, 40, 50, 150)).toEqual({ from: 0, to: 39 });
    });

    it('is nothing with no lines', () => {
        expect(windowAround(-1, 0, 50, 150)).toBeNull();
    });
});

describe('isWindowBehind', () => {
    const window = { from: 450, to: 650 };

    it('is false while the current line is well inside the window', () => {
        expect(isWindowBehind(window, 450, 20000, 50)).toBe(false);
        expect(isWindowBehind(window, 600, 20000, 50)).toBe(false);
    });

    it('is true once the current line is within the lead of the window end', () => {
        expect(isWindowBehind(window, 601, 20000, 50)).toBe(true);
        expect(isWindowBehind(window, 650, 20000, 50)).toBe(true);
    });

    it('is true when a seek lands past either end of the window', () => {
        expect(isWindowBehind(window, 449, 20000, 50)).toBe(true);
        expect(isWindowBehind(window, 9000, 20000, 50)).toBe(true);
        expect(isWindowBehind(window, -1, 20000, 50)).toBe(true);
    });

    it('is false near the end when the window already holds the last line', () => {
        expect(isWindowBehind({ from: 19940, to: 19999 }, 19999, 20000, 50)).toBe(false);
    });

    it('is false before the first line when the window holds the first line', () => {
        expect(isWindowBehind({ from: 0, to: 150 }, -1, 20000, 50)).toBe(false);
    });

    it('is false for a song the window holds whole', () => {
        expect(isWindowBehind({ from: 0, to: 39 }, 39, 40, 50)).toBe(false);
    });
});

describe('extendedWindow', () => {
    it('adds a chunk of lines before the window', () => {
        expect(extendedWindow({ from: 450, to: 650 }, 'before', 100, 20000)).toEqual({ from: 350, to: 650 });
    });

    it('adds a chunk of lines after the window', () => {
        expect(extendedWindow({ from: 450, to: 650 }, 'after', 100, 20000)).toEqual({ from: 450, to: 750 });
    });

    it('stops at the first and last lines of the book', () => {
        expect(extendedWindow({ from: 30, to: 230 }, 'before', 100, 20000)).toEqual({ from: 0, to: 230 });
        expect(extendedWindow({ from: 19800, to: 19950 }, 'after', 100, 20000)).toEqual({ from: 19800, to: 19999 });
    });

    it('is the same window when it already reaches that end', () => {
        expect(extendedWindow({ from: 0, to: 150 }, 'before', 100, 20000)).toEqual({ from: 0, to: 150 });
        expect(extendedWindow({ from: 19800, to: 19999 }, 'after', 100, 20000)).toEqual({ from: 19800, to: 19999 });
    });
});

describe('clippedRange', () => {
    const window = { from: 450, to: 650 };

    it('is the part of the range inside the window', () => {
        expect(clippedRange({ from: 0, to: 19999 }, window)).toEqual({ from: 450, to: 650 });
        expect(clippedRange({ from: 600, to: 700 }, window)).toEqual({ from: 600, to: 650 });
        expect(clippedRange({ from: 400, to: 460 }, window)).toEqual({ from: 450, to: 460 });
    });

    it('is the range itself when the window holds it', () => {
        expect(clippedRange({ from: 500, to: 501 }, window)).toEqual({ from: 500, to: 501 });
    });

    it('is nothing when the range is outside the window', () => {
        expect(clippedRange({ from: 700, to: 800 }, window)).toBeNull();
        expect(clippedRange({ from: 0, to: 449 }, window)).toBeNull();
    });

    it('is nothing with no range or no window', () => {
        expect(clippedRange(null, window)).toBeNull();
        expect(clippedRange({ from: 0, to: 10 }, null)).toBeNull();
    });
});
