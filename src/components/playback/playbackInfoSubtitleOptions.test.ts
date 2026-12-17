import { describe, expect, it } from 'vitest';
import { playbackInfoSubtitleOptions } from './playbackInfoSubtitleOptions';

const settings = (alwaysBurnIn: boolean, preferSdh: boolean) => ({
    alwaysBurnInSubtitleWhenTranscoding: () => alwaysBurnIn,
    preferHearingImpairedSubtitles: () => preferSdh
});

describe('playbackInfoSubtitleOptions', () => {
    it('asks the server for SDH subtitles when this device prefers them', () => {
        expect(playbackInfoSubtitleOptions(settings(false, true)).PreferHearingImpairedSubtitles).toBe(true);
    });

    it('sends false when this device does not prefer them', () => {
        expect(playbackInfoSubtitleOptions(settings(false, false)).PreferHearingImpairedSubtitles).toBe(false);
    });

    it('still sends the burn-in setting beside it', () => {
        expect(playbackInfoSubtitleOptions(settings(true, false))).toEqual({
            AlwaysBurnInSubtitleWhenTranscoding: true,
            PreferHearingImpairedSubtitles: false
        });
    });
});
