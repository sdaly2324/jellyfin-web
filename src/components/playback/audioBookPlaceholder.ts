import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

/**
 * Whether the item is an audiobook placeholder: a book not owned as audio ([MISSING], [NO AUDIOBOOK],
 * [COMING ...]). It never offers Play, on a card or the details page (Sean, 2026-12-18).
 */
export function isAudioBookPlaceholder(item: BaseItemDto): boolean {
    return item.Type === BaseItemKind.AudioBook && item.IsPlaceHolder === true;
}
