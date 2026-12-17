import { describe, expect, it, vi } from 'vitest';
import { hasHearingImpairedSubtitle, serverSubtitleDefault } from './sdhSubtitleDefault';

const subtitle = (extra = {}) => ({ Type: 'Subtitle', ...extra });

describe('hasHearingImpairedSubtitle', () => {
    it('is true for a full SDH subtitle', () => {
        expect(hasHearingImpairedSubtitle({ MediaStreams: [subtitle(), subtitle({ IsHearingImpaired: true })] })).toBe(true);
    });

    it('is false with only regular subtitles', () => {
        expect(hasHearingImpairedSubtitle({ MediaStreams: [subtitle(), subtitle({ IsForced: true })] })).toBe(false);
    });

    it('ignores a forced SDH track: the server never swaps to one', () => {
        expect(hasHearingImpairedSubtitle({ MediaStreams: [subtitle({ IsHearingImpaired: true, IsForced: true })] })).toBe(false);
    });

    it('ignores streams that are not subtitles', () => {
        expect(hasHearingImpairedSubtitle({ MediaStreams: [{ Type: 'Audio', IsHearingImpaired: true }] })).toBe(false);
    });

    it('is false for a source without streams', () => {
        expect(hasHearingImpairedSubtitle({ MediaStreams: null })).toBe(false);
        expect(hasHearingImpairedSubtitle({})).toBe(false);
    });
});

const fakeClient = (sources: unknown[]) => {
    const ajax = vi.fn().mockResolvedValue({ MediaSources: sources });
    return {
        client: { getCurrentUserId: () => 'user-1', getUrl: (path: string) => `https://server/${path}`, ajax },
        ajax
    };
};

describe('serverSubtitleDefault', () => {
    it('asks PlaybackInfo for that source with the SDH preference, not as a playback', async () => {
        const { client, ajax } = fakeClient([{ Id: 'src-1', DefaultSubtitleStreamIndex: 3 }]);

        await serverSubtitleDefault(client, 'src-1');

        const request = ajax.mock.calls[0][0];
        expect(request.type).toBe('POST');
        expect(request.url).toBe('https://server/Items/src-1/PlaybackInfo');
        expect(JSON.parse(request.data)).toEqual({
            UserId: 'user-1',
            MediaSourceId: 'src-1',
            IsPlayback: false,
            AutoOpenLiveStream: false,
            PreferHearingImpairedSubtitles: true
        });
    });

    it('returns the default subtitle index of the asked source', async () => {
        const { client } = fakeClient([{ Id: 'other', DefaultSubtitleStreamIndex: 1 }, { Id: 'src-1', DefaultSubtitleStreamIndex: 3 }]);

        expect(await serverSubtitleDefault(client, 'src-1')).toBe(3);
    });

    it('returns -1 when the server picks no subtitle', async () => {
        const { client } = fakeClient([{ Id: 'src-1', DefaultSubtitleStreamIndex: -1 }]);

        expect(await serverSubtitleDefault(client, 'src-1')).toBe(-1);
    });

    it('returns null when the source is missing or has no default', async () => {
        expect(await serverSubtitleDefault(fakeClient([{ Id: 'other', DefaultSubtitleStreamIndex: 1 }]).client, 'src-1')).toBeNull();
        expect(await serverSubtitleDefault(fakeClient([{ Id: 'src-1' }]).client, 'src-1')).toBeNull();
        expect(await serverSubtitleDefault(fakeClient([]).client, 'src-1')).toBeNull();
    });
});
