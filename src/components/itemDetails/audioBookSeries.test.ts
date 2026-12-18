import { describe, expect, test } from 'vitest';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { formatSeriesPosition, hasSeriesRow } from './audioBookSeries';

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

    test('a number past the count is shown as is, so a missing placeholder shows up', () => {
        expect(formatSeriesPosition(7, 6)).toBe('7/6');
    });
});
