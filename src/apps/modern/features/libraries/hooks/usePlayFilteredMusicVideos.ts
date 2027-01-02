import type { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { useMemo } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import type { ItemDto } from 'types/base/models/item-dto';
import type { LibraryViewSettings } from 'types/library';
import type { LibraryTab } from 'types/libraryTab';

import { findFilteredMusicVideos, isFilteredMusicVideoFolders } from '../utils/filteredMusicVideos';

interface PlayFilteredMusicVideosOptions {
    item: ItemDto | undefined
    viewType: LibraryTab
    collectionType: CollectionType | undefined
    libraryViewSettings: LibraryViewSettings
}

/**
 * Plays, or shuffles, every clip the filters of a music video library's folders stand for. The playback manager can't: of
 * a list of clips it plays the page on screen, in that order, and of a list with folders only what the first item says.
 * @returns The function that plays them; null in any other view, and without a filter.
 */
export function usePlayFilteredMusicVideos({
    item,
    viewType,
    collectionType,
    libraryViewSettings
}: PlayFilteredMusicVideosOptions): ((isShuffle: boolean) => Promise<void>) | null {
    const { api, user } = useApi();
    const userId = user?.Id;
    const libraryId = item?.Id;

    return useMemo(() => {
        if (!api || !userId || !libraryId || !isFilteredMusicVideoFolders(viewType, collectionType, libraryViewSettings)) {
            return null;
        }

        return async (isShuffle: boolean) => {
            const clips = await findFilteredMusicVideos({ api, userId, libraryId, settings: libraryViewSettings, isShuffle });
            if (clips.length) {
                await playbackManager.play({ items: clips, autoplay: true });
            }
        };
    }, [api, collectionType, libraryId, libraryViewSettings, userId, viewType]);
}
