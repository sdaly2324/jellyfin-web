import type { Api } from '@jellyfin/sdk';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

import type { ItemDto } from 'types/base/models/item-dto';
import type { LibraryViewSettings } from 'types/library';
import { LibraryTab } from 'types/libraryTab';
import { getAlphaPickerQuery, getFiltersQuery } from 'utils/items';
import { musicVideoSearchTypes } from 'utils/musicVideoFilters';
import { findMusicVideosToPlay, MAX_MUSIC_VIDEOS_TO_PLAY } from 'utils/musicVideoPlayback';

const searchTypesOf = (settings: LibraryViewSettings) => (
    musicVideoSearchTypes([BaseItemKind.Folder, BaseItemKind.MusicVideo], settings.Filters)
);

/**
 * Whether the view shows a music video library's folders with a filter picked, so that playing it must look for the
 * clips. A letter among played or unplayed folders is left out: it is the letter of the folders, not of their clips.
 */
export function isFilteredMusicVideoFolders(
    viewType: LibraryTab,
    collectionType: CollectionType | undefined,
    settings: LibraryViewSettings
): boolean {
    return viewType === LibraryTab.Folders
        && collectionType === CollectionType.Musicvideos
        && Object.values(settings.Filters ?? {}).some(picked => !!picked?.length)
        && !(settings.Alphabet && !searchTypesOf(settings));
}

/** The same settings for the clips of a folder they found: its being a favorite and its letter say nothing of its clips. */
const settingsInsideFolder = (settings: LibraryViewSettings): LibraryViewSettings => ({
    ...settings,
    Alphabet: undefined,
    Filters: {
        ...settings.Filters,
        Status: settings.Filters?.Status?.filter(status => status !== ItemFilter.IsFavorite)
    }
});

interface FilteredMusicVideosOptions {
    api: Api
    userId: string
    libraryId: string
    settings: LibraryViewSettings
    isShuffle: boolean
}

/** The clips to play for the filters of a music video library's folders, those on other pages too. */
export function findFilteredMusicVideos({
    api,
    userId,
    libraryId,
    settings,
    isShuffle
}: FilteredMusicVideosOptions): Promise<ItemDto[]> {
    return findMusicVideosToPlay(async (types, folderId) => {
        const querySettings = folderId ? settingsInsideFolder(settings) : settings;
        const { data } = await getLibraryApi(api).getItems({
            userId,
            parentId: folderId ?? libraryId,
            recursive: true,
            includeItemTypes: types,
            ...getFiltersQuery(LibraryTab.Folders, querySettings),
            ...getAlphaPickerQuery(querySettings),
            sortBy: isShuffle ? [ItemSortBy.Random] : settings.SortBy,
            sortOrder: [settings.SortOrder],
            limit: MAX_MUSIC_VIDEOS_TO_PLAY
        });
        return (data.Items ?? []) as ItemDto[];
    }, searchTypesOf(settings), isShuffle);
}
