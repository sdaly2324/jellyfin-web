import { describe, expect, it } from 'vitest';

import { getMusicGenreUrl } from './musicGenreUrl';

describe('getMusicGenreUrl', () => {
    it('opens a genre of the Music library on its albums, the page\'s own default', () => {
        expect(getMusicGenreUrl({ genreId: 'g1', serverId: 's1', parentId: 'p1', context: 'music' }))
            .toBe('#/list?musicGenreId=g1&serverId=s1&parentId=p1');
    });

    it('opens a genre of a music video library on its videos', () => {
        expect(getMusicGenreUrl({ genreId: 'g1', serverId: 's1', parentId: 'p1', context: 'musicvideos' }))
            .toBe('#/list?musicGenreId=g1&serverId=s1&type=MusicVideo&parentId=p1');
    });

    it('leaves the library out when there is none', () => {
        expect(getMusicGenreUrl({ genreId: 'g1', serverId: 's1' })).toBe('#/list?musicGenreId=g1&serverId=s1');
    });
});
