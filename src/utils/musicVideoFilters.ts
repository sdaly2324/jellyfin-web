import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter';

import type { Filters } from 'types/library';

/** The filters of the older list view: boxes ticked or not, and ids or types joined into one text. */
type ListFilters = Record<string, boolean | string | null | undefined>;

/** The filters that say something about an artist folder too. */
const FOLDER_FILTERS: string[] = [ItemFilter.IsPlayed, ItemFilter.IsUnplayed, ItemFilter.IsFavorite];

/**
 * What to search for inside the artist folders. Only clips have a year, a genre, a size and so on. Folders must be left
 * out then: the server gives a folder the rating of its clips, so they would be found beside them.
 */
function searchTypes(hasClipFilter: boolean, isFavorite: boolean): BaseItemKind[] | null {
    if (hasClipFilter) return [BaseItemKind.MusicVideo];
    if (isFavorite) return [BaseItemKind.Folder, BaseItemKind.MusicVideo];
    return null;
}

/**
 * The item types a filter on the folders of a music video library has to search for, inside the folders too. Null when
 * the folders themselves are to be listed: without a filter, with only played or unplayed (an artist is played once all
 * clips are), and in any other library.
 * @param itemTypes What the view shows.
 * @param filters The filters picked.
 */
export function musicVideoSearchTypes(itemTypes: BaseItemKind[], filters: Filters | undefined): BaseItemKind[] | null {
    if (!itemTypes.includes(BaseItemKind.MusicVideo)) return null;

    const { Status: status, ...clipFilters } = filters ?? {};
    return searchTypes(
        !!status?.includes(ItemFilter.IsResumable) || Object.values(clipFilters).some(picked => !!picked?.length),
        !!status?.includes(ItemFilter.IsFavorite)
    );
}

/**
 * The same for the older list view of a music video library.
 * @param filters All the filters of the view, ticked or not.
 */
export function musicVideoSearchTypesInList(filters: ListFilters): BaseItemKind[] | null {
    return searchTypes(
        Object.entries(filters).some(([name, picked]) => picked && !FOLDER_FILTERS.includes(name)),
        !!filters.IsFavorite
    );
}
