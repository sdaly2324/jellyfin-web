import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Set by webpack in the app
vi.hoisted(() => {
    vi.stubGlobal('__WEBPACK_SERVE__', false);
});

// The real player, with only the app around it replaced: these tests are here to fail if an upstream change stops
// the player from keeping its last picture between two videos.
vi.mock('../../components/playback/playbackmanager', () => ({
    playbackManager: { trackHasSecondarySubtitleSupport: () => false, getMaxStreamingBitrate: () => 0 }
}));
vi.mock('../../components/router/appRouter', () => ({ appRouter: { showVideoOsd: () => Promise.resolve() } }));
vi.mock('../../components/apphost', () => ({ appHost: { supports: () => true } }));
// eslint-disable-next-line @typescript-eslint/naming-convention -- the real module's export name
vi.mock('../../components/backdrop/backdrop', () => ({ setBackdropTransparency: vi.fn(), TRANSPARENCY_LEVEL: {} }));
vi.mock('../../components/itemHelper', () => ({ default: {} }));
vi.mock('../../components/subtitlesettings/subtitleappearancehelper', () => ({ default: {} }));
vi.mock('../../apps/legacy/features/playback/utils/subtitleStyles', () => ({ useCustomSubtitles: () => false }));
vi.mock('../../lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));
vi.mock('../../lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('../../scripts/settings/userSettings', () => ({ currentSettings: {} }));
vi.mock('../../scripts/settings/webSettings', () => ({ getIncludeCorsCredentials: () => Promise.resolve(false) }));
vi.mock('../../scripts/browserDeviceProfile', () => ({ default: () => ({}), canPlaySecondaryAudio: () => false }));

import { HtmlVideoPlayer } from './plugin';

const streamOf = (name: string) => ({
    url: `http://server/Videos/${name}/stream.mp4`,
    playMethod: 'DirectPlay',
    fullscreen: false,
    playerStartPositionTicks: 0,
    item: { Id: name },
    mediaSource: { Id: name, Container: 'mp4', RunTimeTicks: 80000000, MediaStreams: [] }
});

const currentVideo = () => document.querySelector<HTMLVideoElement>('.videoPlayerContainer video')!;
const heldFrames = () => document.querySelectorAll('.videoPlayerContainer .heldVideoFrame');

/** Gives the video a picture, which jsdom never does. */
const showPicture = (video: HTMLVideoElement) => {
    for (const [name, value] of Object.entries({ readyState: 4, videoWidth: 1920, videoHeight: 1080 })) {
        Object.defineProperty(video, name, { value, configurable: true });
    }
};

describe('HtmlVideoPlayer between two videos', () => {
    let player: InstanceType<typeof HtmlVideoPlayer>;

    beforeEach(async () => {
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
        vi.spyOn(HTMLMediaElement.prototype, 'load').mockReturnValue();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as null);

        player = new HtmlVideoPlayer();
        await player.play(streamOf('first'));
        showPicture(currentVideo());
        currentVideo().dispatchEvent(new Event('playing'));
    });

    afterEach(() => {
        player.destroy();
    });

    it('says that it keeps its last picture, so the spinner can wait', () => {
        expect(player.holdsLastFrame).toBe(true);
    });

    it('keeps the last picture when a video ends, until the next one plays', async () => {
        currentVideo().dispatchEvent(new Event('ended'));
        expect(heldFrames()).toHaveLength(1);

        await player.play(streamOf('second'));
        expect(heldFrames()).toHaveLength(1);

        currentVideo().dispatchEvent(new Event('playing'));
        expect(heldFrames()).toHaveLength(0);
    });

    it('keeps the last picture when the next video is picked before the end', async () => {
        await player.stop(false);
        expect(heldFrames()).toHaveLength(1);
    });

    it('leaves nothing on screen when playback is stopped for good', async () => {
        await player.stop(true);
        expect(document.querySelector('.videoPlayerContainer')).toBeNull();
        expect(heldFrames()).toHaveLength(0);
    });
});
