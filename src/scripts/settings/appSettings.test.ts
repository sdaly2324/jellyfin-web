import { afterEach, describe, expect, it } from 'vitest';
import appSettings from './appSettings';

describe('appSettings.preferHearingImpairedSubtitles', () => {
    afterEach(() => {
        localStorage.clear();
    });

    it('is off on a device that never set it', () => {
        expect(appSettings.preferHearingImpairedSubtitles()).toBe(false);
    });

    it('remembers true and false', () => {
        appSettings.preferHearingImpairedSubtitles(true);
        expect(appSettings.preferHearingImpairedSubtitles()).toBe(true);

        appSettings.preferHearingImpairedSubtitles(false);
        expect(appSettings.preferHearingImpairedSubtitles()).toBe(false);
    });

    it('is stored on this device, not per user (like the burn-in setting beside it)', () => {
        appSettings.preferHearingImpairedSubtitles(true);
        expect(localStorage.getItem('preferHearingImpairedSubtitles')).toBe('true');
    });
});
