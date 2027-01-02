import { describe, expect, it, vi } from 'vitest';

import cardBuilder from './cardBuilder';

vi.mock('elements/emby-button/paper-icon-button-light', () => ({}));
vi.mock('elements/emby-progressbar/emby-progressbar', () => ({}));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApiClient: () => ({ serverId: () => 'server' }), getApi: () => ({}) }
}));
vi.mock('../apphost', () => ({ appHost: {}, safeAppHost: {} }));
vi.mock('../focusManager', () => ({ default: {} }));
vi.mock('../images/imageLoader', () => ({ default: { getPrimaryImageAspectRatio: () => null } }));
vi.mock('../layoutManager', () => ({ default: { desktop: true } }));
vi.mock('../playback/playbackmanager', () => ({ playbackManager: { canPlay: () => true } }));
vi.mock('../router/appRouter', () => ({
    appRouter: { getRouteUrl: ({ Id, ServerId, Type }: Record<string, string>) => `#/${Type}/${Id}/${ServerId}` }
}));
vi.mock('../shortcuts', () => ({ default: { getShortcutAttributesHtml: () => '' } }));

describe('getCardsHtml', () => {
    // The Home rows compare the items they drew with the server's next answer to see whether a row changed.
    it('links a music album to its artist without changing the item', () => {
        const album = {
            Id: 'album', ServerId: 'server', Type: 'MusicAlbum', Name: 'Album', IsFolder: true,
            AlbumArtists: [{ Id: 'artist', Name: 'Artist' }]
        };
        const original = JSON.parse(JSON.stringify(album));

        const html = cardBuilder.getCardsHtml({ items: [ album ], shape: 'square', showTitle: true, showParentTitle: true });

        expect(html).toContain('href="#/MusicArtist/artist/server"');
        expect(album).toEqual(original);
    });
});
