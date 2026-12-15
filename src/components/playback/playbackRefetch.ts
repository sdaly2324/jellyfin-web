/** The parts of a queued item that decide whether it is fetched again before playback. */
interface QueuedItem {
    Id?: string;
    ServerId?: string;
    MediaType?: string;
    Chapters?: unknown;
}

const needsChapters = (item: QueuedItem): item is QueuedItem & { Id: string } =>
    // No Id = not a server item (a YouTube trailer is a URL): there is nothing to fetch, and its
    // undefined Id went out as "Ids=," and held the trailer back 5 s (2026-12-15).
    Boolean(item.Id)
    && (item.MediaType === 'Audio' || item.MediaType === 'Video')
    && item.Chapters == null;

/**
 * The Ids to fetch again before playback, so audio and video play with their chapters
 * (audiobook chapters, cherry-picked upstream PR #8169): the server items that came without
 * them. Empty when the queue mixes servers.
 */
export function playbackRefetchIds(items: QueuedItem[]): string[] {
    const serverId = items[0]?.ServerId;
    if (!serverId || !items.every(item => item.ServerId === serverId)) return [];

    return items.filter(needsChapters).map(item => item.Id);
}
