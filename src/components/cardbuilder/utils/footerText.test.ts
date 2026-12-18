import { describe, expect, test } from 'vitest';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { getAudioBookAuthor, isParentTitleUnderneath } from './footerText';

describe('isParentTitleUnderneath', () => {
    test.each([
        BaseItemKind.MusicAlbum,
        BaseItemKind.Audio,
        BaseItemKind.MusicVideo,
        // a one-file audiobook has Album = its own title: the title goes on top, the author under it
        BaseItemKind.AudioBook
    ])('%s: title on top, parent under it', (itemType) => {
        expect(isParentTitleUnderneath(itemType)).toBe(true);
    });

    test.each([
        BaseItemKind.Movie,
        BaseItemKind.Episode,
        BaseItemKind.Book,
        BaseItemKind.Folder
    ])('%s: parent on top', (itemType) => {
        expect(isParentTitleUnderneath(itemType)).toBe(false);
    });

    test('no type: parent on top', () => {
        expect(isParentTitleUnderneath(undefined)).toBe(false);
    });
});

describe('getAudioBookAuthor', () => {
    test('the album artist tag is the author', () => {
        expect(getAudioBookAuthor({ AlbumArtist: 'Ian C. Esslemont' })).toBe('Ian C. Esslemont');
    });

    test('without it, the album artists list, joined', () => {
        expect(getAudioBookAuthor({
            AlbumArtists: [{ Name: 'Kevin J. Anderson' }, { Name: 'Brian Herbert' }]
        })).toBe('Kevin J. Anderson / Brian Herbert');
    });

    test('album artists with no name are skipped', () => {
        expect(getAudioBookAuthor({ AlbumArtists: [{ Name: null }, { Name: 'Valmiki' }] })).toBe('Valmiki');
    });

    test('no author at all: empty, never the album', () => {
        expect(getAudioBookAuthor({ Album: 'Assail' })).toBe('');
        expect(getAudioBookAuthor({ AlbumArtists: [] })).toBe('');
    });
});
