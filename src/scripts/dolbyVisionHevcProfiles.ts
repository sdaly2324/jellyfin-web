interface DolbyVisionBrowser {
    xboxOne?: boolean
    web0sVersion?: number
}

/**
 * The HEVC Dolby Vision profiles a device with Dolby Vision can play.
 * Imports nothing from the app, so that it can be tested by itself.
 */
export function supportedDolbyVisionProfilesHevc(
    videoTestElement: Pick<HTMLVideoElement, 'canPlayType'>,
    browser: DolbyVisionBrowser
): number[] {
    if (browser.xboxOne) return [5, 8];
    if (!videoTestElement.canPlayType) return [];

    const { web0sVersion = 0 } = browser;
    const isReported = (codec: string) => !!videoTestElement.canPlayType(`video/mp4; codecs="${codec}"`).replace(/no/, '');

    const supportedProfiles: number[] = [];
    // Profiles 5/8 4k@24fps
    // LG TVs don't report profile 5 either. Proven on a C4 only, from MKV, which LG allows from webOS 25 on.
    // It has no HDR10 fallback, so a TV that can't play it would show wrong colors: older versions stay out.
    if (isReported('dvh1.05.06') || web0sVersion >= 25) {
        supportedProfiles.push(5);
    }
    // LG TVs from at least 2020 onwards should support profile 8, but they don't report it.
    if (isReported('dvh1.08.06') || web0sVersion >= 4) {
        supportedProfiles.push(8);
    }
    return supportedProfiles;
}
