import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

/**
 * Whether music videos are being filtered by genre. Their library lists artist folders, which have no genres: a genre
 * picked there has to search inside the folders, or nothing is found.
 * @param itemTypes What the view shows.
 * @param genres The genres picked: names or ids, as a list or as the filter menu's joined text.
 */
export function isGenreFilterForMusicVideos(itemTypes: BaseItemKind[], genres: string | string[] | null | undefined): boolean {
    return itemTypes.includes(BaseItemKind.MusicVideo) && !!genres?.length;
}
