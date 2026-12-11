import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

import type { ItemDto } from 'types/base/models/item-dto';

/**
 * Whether the lyrics page has something to show for this item: a song with lyrics, or an audiobook with
 * lyrics (a read-along .lrc sidecar next to the book, which the server serves like a song's).
 */
export function canShowLyrics(item: ItemDto | null | undefined): boolean {
    if (!item?.HasLyrics) return false;
    return item.Type === BaseItemKind.Audio || item.Type === BaseItemKind.AudioBook;
}
