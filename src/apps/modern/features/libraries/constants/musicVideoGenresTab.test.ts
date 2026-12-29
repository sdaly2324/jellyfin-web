import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { describe, expect, it } from 'vitest';

import { LibraryTab } from 'types/libraryTab';

import { LibraryRoutes } from './libraryRoutes';
import musicVideosViews from './views/musicvideos';

const tabs = LibraryRoutes.find(({ path }) => path === '/musicvideos')?.views ?? [];

describe('the Music Videos page', () => {
    it('has a Genres tab showing its videos', () => {
        const genresTab = tabs.find(({ view }) => view === LibraryTab.Genres);

        expect(genresTab?.label).toBe('Genres');
        expect(musicVideosViews[genresTab?.index ?? -1]).toMatchObject({
            viewType: LibraryTab.Genres,
            collectionType: CollectionType.Musicvideos,
            itemType: [BaseItemKind.MusicVideo]
        });
    });

    it('opens every tab on the content of the same name', () => {
        expect(tabs.map(({ index }) => musicVideosViews[index]?.viewType)).toEqual(tabs.map(({ view }) => view));
    });
});
