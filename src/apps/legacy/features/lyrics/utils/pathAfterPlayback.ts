interface PlayedItem {
    Id?: string | null;
    AlbumId?: string | null;
    ServerId?: string | null;
}

/**
 * The page the lyrics page gives way to when playback ends: the played song's album, or the item's own page when it
 * has no album (an audiobook). Null when the item has no page.
 */
export function pathAfterPlayback(item: PlayedItem | null | undefined): string | null {
    const pageItemId = item?.AlbumId || item?.Id;
    if (!pageItemId || !item?.ServerId) return null;
    return `/details?id=${pageItemId}&serverId=${item.ServerId}`;
}
