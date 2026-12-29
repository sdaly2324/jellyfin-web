import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { describe, expect, it } from 'vitest';

import { isGenreFilterForMusicVideos } from './musicVideoGenres';

const folderTab = [BaseItemKind.Folder, BaseItemKind.MusicVideo];

describe('isGenreFilterForMusicVideos', () => {
    it('is true when music videos are filtered by a genre', () => {
        expect(isGenreFilterForMusicVideos(folderTab, ['Metal'])).toBe(true);
        expect(isGenreFilterForMusicVideos([BaseItemKind.MusicVideo], 'genre-id')).toBe(true);
    });

    it('is false without a genre, so the artist folders still show', () => {
        for (const genres of [undefined, null, '', []]) {
            expect(isGenreFilterForMusicVideos(folderTab, genres)).toBe(false);
        }
    });

    it('is false for other folders, whatever the genre', () => {
        expect(isGenreFilterForMusicVideos([BaseItemKind.Folder, BaseItemKind.Video], ['Metal'])).toBe(false);
        expect(isGenreFilterForMusicVideos([], ['Metal'])).toBe(false);
    });
});
