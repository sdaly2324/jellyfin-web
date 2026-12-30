/**
 * How the music player changes a track's volume from its loudness value: 'Off', 'TrackGain' or 'AlbumGain'.
 * A device that never chose gets 'Off', so music plays at its own level (stock Jellyfin: 'TrackGain').
 */
export function audioNormalizationMode(savedMode: string | null | undefined): string {
    return savedMode || 'Off';
}
