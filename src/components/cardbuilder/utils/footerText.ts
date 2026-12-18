import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

const PARENT_TITLE_UNDERNEATH_TYPES: ReadonlySet<string> = new Set([
    BaseItemKind.MusicAlbum,
    BaseItemKind.Audio,
    BaseItemKind.MusicVideo,
    // A one-file audiobook's Album is its own title, so a parent line on top only repeated it (Sean, 2026-12-18).
    BaseItemKind.AudioBook
]);

/** Whether a card shows the item's own title on top and its parent (album, artist, author) under it. */
export function isParentTitleUnderneath(itemType: string | null | undefined): boolean {
    return !!itemType && PARENT_TITLE_UNDERNEATH_TYPES.has(itemType);
}

/** An audiobook's author, as its card shows it: the album artist tag, else the album artists list. */
export function getAudioBookAuthor(item: BaseItemDto): string {
    if (item.AlbumArtist) {
        return item.AlbumArtist;
    }

    return (item.AlbumArtists ?? [])
        .map(artist => artist.Name)
        .filter(Boolean)
        .join(' / ');
}
