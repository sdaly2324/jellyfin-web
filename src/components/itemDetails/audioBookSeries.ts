import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

/** Whether the details page shows a Series row for this item: an audiobook whose SERIES tag named one. */
export function hasSeriesRow(item: BaseItemDto): boolean {
    return item.Type === BaseItemKind.AudioBook && !!item.SeriesName;
}

/**
 * How many books the series has, from every audiobook with its series name, whoever wrote it (placeholders included;
 * Sean, 2026-12-18: co-written Pern showed Todd McCaffrey's Dragonsblood as "22/4" when only the book's own authors
 * counted): one per book number, so two narrations of the same series count once (Malazan's John Haag folder holds
 * only books 4-10). A book without a number counts on its own. Undefined when none of the books is in the series.
 */
export function seriesBookCount(seriesName: string, books: BaseItemDto[]): number | undefined {
    const inSeries = books.filter(book => book.SeriesName === seriesName);
    const numbered = new Set(inSeries.filter(book => book.IndexNumber != null).map(book => book.IndexNumber));
    const count = numbered.size + inSeries.filter(book => book.IndexNumber == null).length;
    return count || undefined;
}

/**
 * "N/total": the book's number in its series and how many books the series has (seriesBookCount). A number past the
 * count shows alone: that series' total is unknown (Sean, 2026-12-18: huge multi-author series such as The Horus
 * Heresy get no placeholders, and Fulgrim read "5/1").
 */
export function formatSeriesPosition(indexNumber: number | null | undefined, bookCount: number | undefined): string {
    if (indexNumber == null) {
        return '';
    }

    return bookCount && indexNumber <= bookCount ? `${indexNumber}/${bookCount}` : `${indexNumber}`;
}
