import { describe, expect, it } from 'vitest';

import { pathAfterPlayback } from './pathAfterPlayback';

describe('pathAfterPlayback', () => {
    it('is the album of a song', () => {
        expect(pathAfterPlayback({ Id: 'song', AlbumId: 'album', ServerId: 'server' }))
            .toBe('/details?id=album&serverId=server');
    });

    it('is the item itself without an album: an audiobook, a loose song', () => {
        expect(pathAfterPlayback({ Id: 'book', ServerId: 'server' })).toBe('/details?id=book&serverId=server');
        expect(pathAfterPlayback({ Id: 'song', AlbumId: null, ServerId: 'server' })).toBe('/details?id=song&serverId=server');
    });

    it('is null when there is no page to show', () => {
        expect(pathAfterPlayback(undefined)).toBeNull();
        expect(pathAfterPlayback(null)).toBeNull();
        expect(pathAfterPlayback({ ServerId: 'server' })).toBeNull();
        expect(pathAfterPlayback({ Id: 'song', AlbumId: 'album' })).toBeNull();
    });
});
