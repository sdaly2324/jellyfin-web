import { describe, expect, test } from 'vitest';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { albumUnderTitle, artistLineLabel } from './audioBookNameLine';

const erikson = [{ Id: 'e', Name: 'Steven Erikson' }];

describe('artistLineLabel: the line under the title names the AUTHOR on an audiobook (Sean, 2026-12-18)', () => {
    test('one author', () => {
        expect(artistLineLabel({ Type: BaseItemKind.AudioBook, AlbumArtists: erikson })).toBe('Author');
    });

    test('several authors', () => {
        expect(artistLineLabel({
            Type: BaseItemKind.AudioBook,
            AlbumArtists: [{ Id: 'a', Name: 'Anne McCaffrey' }, { Id: 't', Name: 'Todd McCaffrey' }]
        })).toBe('Authors');
    });

    test.each([BaseItemKind.Audio, BaseItemKind.MusicAlbum, BaseItemKind.MusicVideo])('%s keeps the plain artist line', type => {
        expect(artistLineLabel({ Type: type, AlbumArtists: erikson })).toBeNull();
    });
});

describe('albumUnderTitle', () => {
    test('an audiobook whose album is its own title: not repeated', () => {
        expect(albumUnderTitle({ Type: BaseItemKind.AudioBook, Name: 'Gardens of the Moon', Album: 'Gardens of the Moon' }))
            .toBe(false);
    });

    test('an audiobook with a different album name: shown', () => {
        expect(albumUnderTitle({ Type: BaseItemKind.AudioBook, Name: 'Bala Kanda', Album: 'Ramayana' })).toBe(true);
    });

    test('a song named like its album keeps the album (music unchanged)', () => {
        expect(albumUnderTitle({ Type: BaseItemKind.Audio, Name: 'Thriller', Album: 'Thriller' })).toBe(true);
    });
});
