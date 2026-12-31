import { describe, expect, it, vi } from 'vitest';

import { detectBrowser } from './browser';
import { supportedDolbyVisionProfilesHevc } from './dolbyVisionHevcProfiles';

const USER_AGENTS = {
    webOs25: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.270 Safari/537.36 WebAppManager',
    webOs24: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.5359.211 Safari/537.36 WebAppManager',
    webOs3: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/38.0.2125.122 Safari/537.36 WebAppManager',
    desktopChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
    xbox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0 WebView2 Xbox'
};

const PROFILE_5 = 'video/mp4; codecs="dvh1.05.06"';
const PROFILE_8 = 'video/mp4; codecs="dvh1.08.06"';

/** The profiles found in this browser, whose video element says it can play only the given types. */
const profilesIn = (userAgent: string, playableTypes: string[] = []) => {
    // The webOS version is read from the navigator's own user agent
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    const videoTestElement = {
        canPlayType: (type: string): CanPlayTypeResult => (playableTypes.includes(type) ? 'probably' : '')
    };
    return supportedDolbyVisionProfilesHevc(videoTestElement, detectBrowser(userAgent));
};

describe('supportedDolbyVisionProfilesHevc', () => {
    it('should find profiles 5 and 8 on an LG TV with webOS 25, which reports neither', () => {
        expect(profilesIn(USER_AGENTS.webOs25)).toEqual([5, 8]);
    });

    it('should find only profile 8 on an LG TV with webOS 24, which reports neither', () => {
        expect(profilesIn(USER_AGENTS.webOs24)).toEqual([8]);
    });

    it('should find no profile on an LG TV with webOS 3, which reports neither', () => {
        expect(profilesIn(USER_AGENTS.webOs3)).toEqual([]);
    });

    it('should find only what a non-LG browser reports', () => {
        expect(profilesIn(USER_AGENTS.desktopChrome)).toEqual([]);
        expect(profilesIn(USER_AGENTS.desktopChrome, [PROFILE_8])).toEqual([8]);
        expect(profilesIn(USER_AGENTS.desktopChrome, [PROFILE_5, PROFILE_8])).toEqual([5, 8]);
    });

    it('should find profiles 5 and 8 on an Xbox, which reports neither', () => {
        expect(profilesIn(USER_AGENTS.xbox)).toEqual([5, 8]);
    });
});
