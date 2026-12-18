import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

/**
 * The label in front of the artist line under the title: an audiobook's album artists are its authors, so the line
 * reads "Author: Steven Erikson" (Sean, 2026-12-18). Null for everything else, whose plain artist line is unchanged.
 * Returns the translation key.
 */
export function artistLineLabel(item: BaseItemDto): 'Author' | 'Authors' | null {
    if (item.Type !== BaseItemKind.AudioBook || !item.AlbumArtists?.length) {
        return null;
    }

    return item.AlbumArtists.length > 1 ? 'Authors' : 'Author';
}

/** Whether the album goes on that line too: not for an audiobook whose album is just its own title. */
export function albumUnderTitle(item: BaseItemDto): boolean {
    return !(item.Type === BaseItemKind.AudioBook && item.Album === item.Name);
}
