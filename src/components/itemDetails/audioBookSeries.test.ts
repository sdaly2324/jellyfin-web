import { describe, expect, test } from 'vitest';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { formatSeriesPosition, hasSeriesRow, seriesBookCount } from './audioBookSeries';

const malazan = (indexNumber?: number, seriesName = 'Malazan Book of the Fallen') => ({
    Type: BaseItemKind.AudioBook, SeriesName: seriesName, IndexNumber: indexNumber
});

describe('seriesBookCount', () => {
    test('two narrations of one series count each book once (Haag 4-10 + Lister/Page 1-10 = 10)', () => {
        const lister = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => malazan(n));
        const haag = [4, 5, 6, 7, 8, 9, 10].map(n => malazan(n));
        expect(seriesBookCount('Malazan Book of the Fallen', [...haag, ...lister])).toBe(10);
    });

    test('only books of the same series count', () => {
        const books = [malazan(1), malazan(2), malazan(1, 'Witness'), malazan(2, 'Witness'), malazan(3, 'Witness')];
        expect(seriesBookCount('Witness', books)).toBe(3);
    });

    test('a book without a number counts on its own', () => {
        expect(seriesBookCount('In 90 Minutes', [malazan(undefined, 'In 90 Minutes'), malazan(undefined, 'In 90 Minutes')]))
            .toBe(2);
        expect(seriesBookCount('Mixed', [malazan(1, 'Mixed'), malazan(1, 'Mixed'), malazan(undefined, 'Mixed')])).toBe(2);
    });

    test('books of every author count: a co-written series (Pern: Anne, Todd, Gigi McCaffrey = 29)', () => {
        const pern = Array.from({ length: 29 }, (_, i) => ({
            ...malazan(i + 1, 'Pern'),
            AlbumArtists: [{ Name: [22, 25, 26].includes(i + 1) ? 'Todd McCaffrey' : i + 1 === 29 ? 'Gigi McCaffrey' : 'Anne McCaffrey' }]
        }));
        expect(seriesBookCount('Pern', pern)).toBe(29);
    });

    test('a half number (2.5) is its own book', () => {
        expect(seriesBookCount('S', [malazan(2, 'S'), malazan(2.5, 'S')])).toBe(2);
    });

    test('no books of the series: no count', () => {
        expect(seriesBookCount('Malazan Book of the Fallen', [])).toBeUndefined();
        expect(seriesBookCount('Malazan Book of the Fallen', [malazan(1, 'Witness')])).toBeUndefined();
    });
});

describe('hasSeriesRow', () => {
    test('an audiobook with a series', () => {
        expect(hasSeriesRow({ Type: BaseItemKind.AudioBook, SeriesName: 'Novels of the Malazan Empire' })).toBe(true);
    });

    test('a standalone audiobook: no row', () => {
        expect(hasSeriesRow({ Type: BaseItemKind.AudioBook })).toBe(false);
        expect(hasSeriesRow({ Type: BaseItemKind.AudioBook, SeriesName: '' })).toBe(false);
    });

    test.each([
        BaseItemKind.Audio,
        BaseItemKind.Episode,
        BaseItemKind.Book
    ])('%s: never, even with a series name', (itemType) => {
        expect(hasSeriesRow({ Type: itemType, SeriesName: 'Some Series' })).toBe(false);
    });
});

describe('formatSeriesPosition', () => {
    test('book N of the books in the series', () => {
        expect(formatSeriesPosition(6, 6)).toBe('6/6');
        expect(formatSeriesPosition(2, 9)).toBe('2/9');
    });

    test('no number (a series with unnumbered books): no position', () => {
        expect(formatSeriesPosition(undefined, 25)).toBe('');
        expect(formatSeriesPosition(null, 25)).toBe('');
    });

    test('count unknown: the number alone', () => {
        expect(formatSeriesPosition(6, undefined)).toBe('6');
        expect(formatSeriesPosition(6, 0)).toBe('6');
    });

    test('a number past the count: the number alone (a series with no placeholders, Fulgrim = Horus Heresy 5 of 1 owned)', () => {
        expect(formatSeriesPosition(5, 1)).toBe('5');
        expect(formatSeriesPosition(7, 6)).toBe('7');
    });

    test('the last book of a full series still shows its total', () => {
        expect(formatSeriesPosition(29, 29)).toBe('29/29');
    });
});
