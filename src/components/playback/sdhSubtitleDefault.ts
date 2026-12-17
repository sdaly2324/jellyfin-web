// Fork (sean), "Prefer SDH subtitles": the details page's subtitle dropdown starts on the media source's
// DefaultSubtitleStreamIndex from /Items, which knows nothing of this device's preference, and Play sends that index
// as an explicit choice. So when the device prefers SDH, the page asks the server which track it would pick with the
// preference (PlaybackInfo with PreferHearingImpairedSubtitles) and shows that one. The server stays the only place
// the rule lives (MediaStreamSelector), and a track the user picked before for the video still wins there.

interface MediaStreamLike {
    Type?: string | null;
    IsHearingImpaired?: boolean | null;
    IsForced?: boolean | null;
}

interface MediaSourceLike {
    Id?: string | null;
    MediaStreams?: MediaStreamLike[] | null;
    DefaultSubtitleStreamIndex?: number | null;
}

interface PlaybackInfoClient {
    getCurrentUserId: () => string;
    getUrl: (path: string) => string;
    ajax: (request: { type: string; url: string; data: string; contentType: string; dataType: string }) => Promise<{ MediaSources?: MediaSourceLike[] | null }>;
}

/** Whether the source has a full (not forced) SDH subtitle: only then can the preference change its default. */
export function hasHearingImpairedSubtitle(source: MediaSourceLike): boolean {
    return (source.MediaStreams ?? []).some((s) => s.Type === 'Subtitle' && s.IsHearingImpaired && !s.IsForced);
}

/** The subtitle index the server picks by default for this source when the device prefers SDH; null if it names none. */
export async function serverSubtitleDefault(apiClient: PlaybackInfoClient, mediaSourceId: string): Promise<number | null> {
    const info = await apiClient.ajax({
        type: 'POST',
        url: apiClient.getUrl(`Items/${mediaSourceId}/PlaybackInfo`),
        data: JSON.stringify({
            UserId: apiClient.getCurrentUserId(),
            MediaSourceId: mediaSourceId,
            IsPlayback: false,
            AutoOpenLiveStream: false,
            PreferHearingImpairedSubtitles: true
        }),
        contentType: 'application/json',
        dataType: 'json'
    });
    const source = (info.MediaSources ?? []).find((s) => s.Id === mediaSourceId);
    return source?.DefaultSubtitleStreamIndex ?? null;
}
