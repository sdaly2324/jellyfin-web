import { describe, expect, it } from 'vitest';

import { changedLineRange, lyricIndexAt } from './lyricLines';

const lyrics = [{ Start: 100 }, { Start: 200 }, { Start: 300 }, { Start: 400 }];

describe('lyricIndexAt', () => {
    it('is -1 before the first line starts', () => {
        expect(lyricIndexAt(0, lyrics)).toBe(-1);
        expect(lyricIndexAt(99, lyrics)).toBe(-1);
    });

    it('is the line that has started, from its exact start to just before the next', () => {
        expect(lyricIndexAt(100, lyrics)).toBe(0);
        expect(lyricIndexAt(199, lyrics)).toBe(0);
        expect(lyricIndexAt(200, lyrics)).toBe(1);
        expect(lyricIndexAt(350, lyrics)).toBe(2);
    });

    it('is the last line from its start to the end of the track', () => {
        expect(lyricIndexAt(400, lyrics)).toBe(3);
        expect(lyricIndexAt(1e12, lyrics)).toBe(3);
    });

    it('is -1 with no lines', () => {
        expect(lyricIndexAt(500, [])).toBe(-1);
    });

    it('matches a linear scan on a book-sized list, at every boundary and between', () => {
        const book = Array.from({ length: 7165 }, (_, i) => ({ Start: 1000 + i * 37 }));
        // A backwards scan, not findLastIndex: the production type check targets a lib older than ES2023.
        const linear = (time: number) => {
            let i = book.length - 1;
            while (i >= 0 && book[i].Start > time) i--;
            return i;
        };
        for (let time = 0; time < 1000 + 7165 * 37 + 100; time += 13) {
            expect(lyricIndexAt(time, book)).toBe(linear(time));
        }
    });

    it('takes the last of lines that start at the same time', () => {
        const same = [{ Start: 100 }, { Start: 200 }, { Start: 200 }, { Start: 300 }];
        expect(lyricIndexAt(250, same)).toBe(2);
    });
});

describe('changedLineRange', () => {
    it('is every line on the first paint', () => {
        expect(changedLineRange(undefined, 5, 10)).toEqual({ from: 0, to: 9 });
        expect(changedLineRange(undefined, -1, 10)).toEqual({ from: 0, to: 9 });
    });

    it('is nothing when the line has not changed', () => {
        expect(changedLineRange(5, 5, 10)).toBeNull();
        expect(changedLineRange(-1, -1, 10)).toBeNull();
    });

    it('is the old and the new line on a normal step forward', () => {
        expect(changedLineRange(5, 6, 10)).toEqual({ from: 5, to: 6 });
    });

    it('is every line between on a seek, forward or back', () => {
        expect(changedLineRange(2, 8, 10)).toEqual({ from: 2, to: 8 });
        expect(changedLineRange(8, 2, 10)).toEqual({ from: 2, to: 8 });
    });

    it('starts at line 0 when moving to or from before the first line', () => {
        expect(changedLineRange(-1, 3, 10)).toEqual({ from: 0, to: 3 });
        expect(changedLineRange(3, -1, 10)).toEqual({ from: 0, to: 3 });
    });

    it('is nothing with no lines', () => {
        expect(changedLineRange(undefined, -1, 0)).toBeNull();
    });
});
