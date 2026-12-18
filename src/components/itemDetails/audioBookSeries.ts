import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

/** Whether the details page shows a Series row for this item: an audiobook whose SERIES tag named one. */
export function hasSeriesRow(item: BaseItemDto): boolean {
    return item.Type === BaseItemKind.AudioBook && !!item.SeriesName;
}

/**
 * How many books the series has, from the author's audiobooks (placeholders included): one per book number, so two
 * narrations of the same series count once (Sean, 2026-12-18: Malazan's John Haag folder holds only books 4-10, and
 * counting the book's own folder showed The Crippled God as "10/7"). A book without a number counts on its own.
 * Undefined when none of the books is in the series.
 */
export function seriesBookCount(seriesName: string, books: BaseItemDto[]): number | undefined {
    const inSeries = books.filter(book => book.SeriesName === seriesName);
    const numbered = new Set(inSeries.filter(book => book.IndexNumber != null).map(book => book.IndexNumber));
    const count = numbered.size + inSeries.filter(book => book.IndexNumber == null).length;
    return count || undefined;
}

/**
 * "N/total": the book's number in its series and how many books the series has (seriesBookCount). A number past
 * the count is shown as is: it means a placeholder is missing.
 */
export function formatSeriesPosition(indexNumber: number | null | undefined, bookCount: number | undefined): string {
    if (indexNumber == null) {
        return '';
    }

    return bookCount ? `${indexNumber}/${bookCount}` : `${indexNumber}`;
}
