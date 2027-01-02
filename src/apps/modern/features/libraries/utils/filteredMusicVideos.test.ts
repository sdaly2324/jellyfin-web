import type { Api } from '@jellyfin/sdk';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Filters } from 'types/library';
import { LibraryTab } from 'types/libraryTab';

import { findFilteredMusicVideos, isFilteredMusicVideoFolders } from './filteredMusicVideos';
import { getDefaultLibraryViewSettings } from './settings';

const getItems = vi.hoisted(() => vi.fn());

vi.mock('../../../../../components/layoutManager', () => ({ default: {} }));
vi.mock('../../../../../scripts/settings/userSettings', () => ({}));
vi.mock('@jellyfin/sdk/lib/utils/api/library-api', () => ({ getLibraryApi: () => ({ getItems }) }));

const settingsWith = (filters?: Filters, alphabet?: string) => ({
    ...getDefaultLibraryViewSettings(LibraryTab.Folders),
    StartIndex: 100,
    Filters: filters,
    Alphabet: alphabet
});

describe('isFilteredMusicVideoFolders', () => {
    const isFiltered = (filters?: Filters, alphabet?: string) => (
        isFilteredMusicVideoFolders(LibraryTab.Folders, CollectionType.Musicvideos, settingsWith(filters, alphabet))
    );

    it('is so for the folders of a music video library with a filter picked', () => {
        for (const filters of [{ Genres: ['Metal'] }, { Status: [ItemFilter.IsFavorite] }, { Status: [ItemFilter.IsUnplayed] }]) {
            expect(isFiltered(filters)).toBe(true);
        }
    });

    it('is not so without a filter', () => {
        for (const filters of [undefined, {}, { Genres: [], Status: undefined }]) {
            expect(isFiltered(filters)).toBe(false);
            expect(isFiltered(filters, 'A')).toBe(false);
        }
    });

    it('is not so for a letter among played or unplayed folders, which is not the letter of their clips', () => {
        expect(isFiltered({ Status: [ItemFilter.IsPlayed] }, 'A')).toBe(false);
        expect(isFiltered({ Genres: ['Metal'] }, 'A')).toBe(true);
    });

    it('is not so for other tabs and libraries', () => {
        const settings = settingsWith({ Genres: ['Metal'] });
        expect(isFilteredMusicVideoFolders(LibraryTab.MusicVideos, CollectionType.Musicvideos, settings)).toBe(false);
        expect(isFilteredMusicVideoFolders(LibraryTab.Folders, CollectionType.Homevideos, settings)).toBe(false);
        expect(isFilteredMusicVideoFolders(LibraryTab.Folders, undefined, settings)).toBe(false);
    });
});

describe('findFilteredMusicVideos', () => {
    const api = {} as Api;
    const find = (filters: Filters, isShuffle = false, alphabet?: string) => (
        findFilteredMusicVideos({ api, userId: 'user', libraryId: 'library', settings: settingsWith(filters, alphabet), isShuffle })
    );

    beforeEach(() => {
        getItems.mockReset().mockResolvedValue({ data: { Items: [{ Id: 'clip', Type: BaseItemKind.MusicVideo }] } });
    });

    it('asks for every clip the filters find, not only the page on screen', async () => {
        expect(await find({ Genres: ['Metal'] }, false, 'A')).toEqual([{ Id: 'clip', Type: BaseItemKind.MusicVideo }]);

        const settings = settingsWith();
        expect(getItems).toHaveBeenCalledTimes(1);
        expect(getItems).toHaveBeenCalledWith(expect.objectContaining({
            userId: 'user',
            parentId: 'library',
            recursive: true,
            includeItemTypes: [BaseItemKind.MusicVideo],
            genres: ['Metal'],
            nameStartsWith: 'A',
            sortBy: settings.SortBy,
            sortOrder: [settings.SortOrder],
            limit: 300
        }));
        expect(getItems.mock.calls[0][0]).not.toHaveProperty('startIndex');
    });

    it('asks for a random choice to shuffle', async () => {
        await find({ Genres: ['Metal'] }, true);

        expect(getItems).toHaveBeenCalledWith(expect.objectContaining({ sortBy: [ItemSortBy.Random] }));
    });

    it('asks for all clips of a favorite folder, whatever they are called and favorite or not', async () => {
        getItems.mockResolvedValueOnce({ data: { Items: [{ Id: 'artist', Type: BaseItemKind.Folder }] } });

        expect(await find({ Status: [ItemFilter.IsFavorite, ItemFilter.IsUnplayed] }, false, 'A')).toHaveLength(1);

        const [[first], [second]] = getItems.mock.calls;
        expect(first).toMatchObject({ parentId: 'library', filters: [ItemFilter.IsFavorite, ItemFilter.IsUnplayed], nameStartsWith: 'A' });
        expect(second).toMatchObject({ parentId: 'artist', filters: [ItemFilter.IsUnplayed], includeItemTypes: [BaseItemKind.MusicVideo] });
        expect(second.nameStartsWith).toBeUndefined();
    });
});
