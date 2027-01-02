import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter';
import { VideoType } from '@jellyfin/sdk/lib/generated-client/models/video-type';
import { describe, expect, it } from 'vitest';

import { type Filters, FeatureFilters, VideoBasicFilter } from 'types/library';

import { musicVideoSearchTypes, musicVideoSearchTypesInList } from './musicVideoFilters';

const folderTab = [BaseItemKind.Folder, BaseItemKind.MusicVideo];
const clipsOnly = [BaseItemKind.MusicVideo];

const clipFilters: Filters[] = [
    { Genres: ['Metal'] },
    { Years: [1984] },
    { Tags: ['Live'] },
    { OfficialRatings: ['PG-13'] },
    { Status: [ItemFilter.IsResumable] },
    { VideoBasicFilter: [VideoBasicFilter.IsHD] },
    { VideoTypes: [VideoType.Dvd] },
    { Features: [FeatureFilters.HasSubtitles] }
];

describe('musicVideoSearchTypes', () => {
    it.each(clipFilters)('searches inside the folders for clips only with %j', (filters) => {
        expect(musicVideoSearchTypes(folderTab, filters)).toEqual(clipsOnly);
    });

    it('searches for favorite folders and favorite clips', () => {
        expect(musicVideoSearchTypes(folderTab, { Status: [ItemFilter.IsFavorite] })).toEqual(folderTab);
        expect(musicVideoSearchTypes(folderTab, { Status: [ItemFilter.IsPlayed, ItemFilter.IsFavorite] })).toEqual(folderTab);
    });

    it('searches for clips only when a clip filter is combined with another', () => {
        for (const status of [ItemFilter.IsFavorite, ItemFilter.IsPlayed, ItemFilter.IsUnplayed]) {
            expect(musicVideoSearchTypes(folderTab, { Status: [status], Years: [1984] })).toEqual(clipsOnly);
        }
    });

    it('lists the folders themselves for played and unplayed', () => {
        expect(musicVideoSearchTypes(folderTab, { Status: [ItemFilter.IsPlayed] })).toBeNull();
        expect(musicVideoSearchTypes(folderTab, { Status: [ItemFilter.IsUnplayed] })).toBeNull();
    });

    it('lists the folders without a filter, also after one was cleared', () => {
        for (const filters of [undefined, {}, { Years: undefined, Status: undefined }, { Genres: [], Status: [] }]) {
            expect(musicVideoSearchTypes(folderTab, filters)).toBeNull();
        }
    });

    it('lists the folders of other libraries, whatever the filter', () => {
        for (const filters of [...clipFilters, { Status: [ItemFilter.IsFavorite] }]) {
            expect(musicVideoSearchTypes([BaseItemKind.Folder, BaseItemKind.Video], filters)).toBeNull();
            expect(musicVideoSearchTypes([], filters)).toBeNull();
        }
    });
});

// What the older list view hands over: every filter it knows, ticked or not.
const noneTicked = {
    IsPlayed: false,
    IsUnplayed: false,
    IsFavorite: false,
    IsResumable: false,
    IsHD: false,
    IsSD: false,
    Is4K: false,
    Is3D: false,
    VideoTypes: '',
    SeriesStatus: null,
    GenreIds: '',
    HasSubtitles: null,
    HasTrailer: undefined,
    HasSpecialFeature: null,
    HasThemeSong: null,
    HasThemeVideo: null
};

describe('musicVideoSearchTypesInList', () => {
    it.each([
        { GenreIds: 'genre-id' },
        { VideoTypes: 'Bluray' },
        { IsResumable: true },
        { IsHD: true },
        { IsSD: true },
        { Is4K: true },
        { Is3D: true },
        { HasSubtitles: 'true' },
        { HasTrailer: 'true' },
        { HasSpecialFeature: 'true' },
        { HasThemeSong: 'true' },
        { HasThemeVideo: 'true' }
    ])('searches inside the folders for clips only with %j', (ticked) => {
        expect(musicVideoSearchTypesInList({ ...noneTicked, ...ticked })).toEqual(clipsOnly);
        expect(musicVideoSearchTypesInList({ ...noneTicked, ...ticked, IsFavorite: true })).toEqual(clipsOnly);
    });

    it('searches for favorite folders and favorite clips', () => {
        expect(musicVideoSearchTypesInList({ ...noneTicked, IsFavorite: true })).toEqual(folderTab);
    });

    it('lists the folders themselves without a filter, and for played and unplayed', () => {
        for (const ticked of [{}, { IsPlayed: true }, { IsUnplayed: true }]) {
            expect(musicVideoSearchTypesInList({ ...noneTicked, ...ticked })).toBeNull();
        }
    });
});
