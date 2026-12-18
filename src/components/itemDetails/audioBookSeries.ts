import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

/** Whether the details page shows a Series row for this item: an audiobook whose SERIES tag named one. */
export function hasSeriesRow(item: BaseItemDto): boolean {
    return item.Type === BaseItemKind.AudioBook && !!item.SeriesName;
}

/**
 * "N/total": the book's number in its series and the books in its series folder, placeholders included
 * (Sean, 2026-12-18). A number past the count is shown as is: it means a placeholder is missing.
 */
export function formatSeriesPosition(indexNumber: number | null | undefined, bookCount: number | undefined): string {
    if (indexNumber == null) {
        return '';
    }

    return bookCount ? `${indexNumber}/${bookCount}` : `${indexNumber}`;
}
