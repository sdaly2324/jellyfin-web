/** The per-device subtitle settings the server needs to pick a video's tracks. */
interface DeviceSubtitleSettings {
    alwaysBurnInSubtitleWhenTranscoding: () => boolean;
    preferHearingImpairedSubtitles: () => boolean;
}

/**
 * The subtitle fields of a PlaybackInfo request, from this device's settings. PreferHearingImpairedSubtitles is a
 * field of our server fork (sean): with it, the server's default subtitle is the SDH track of the chosen language.
 */
export function playbackInfoSubtitleOptions(settings: DeviceSubtitleSettings) {
    return {
        AlwaysBurnInSubtitleWhenTranscoding: settings.alwaysBurnInSubtitleWhenTranscoding(),
        PreferHearingImpairedSubtitles: settings.preferHearingImpairedSubtitles()
    };
}
