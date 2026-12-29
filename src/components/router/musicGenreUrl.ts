import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';

interface MusicGenreLink {
    genreId: string
    serverId: string
    /** The library to stay in. */
    parentId?: string | null
    /** The collection type of the library the link is in. */
    context?: string | null
}

/**
 * The address of a music genre's page. The page shows albums unless told otherwise, and a music video library has none,
 * so a genre opened from one asks for its videos.
 */
export function getMusicGenreUrl({ genreId, serverId, parentId, context }: MusicGenreLink): string {
    let url = `#/list?musicGenreId=${genreId}&serverId=${serverId}`;

    if (context === CollectionType.Musicvideos) {
        url += '&type=MusicVideo';
    }

    if (parentId) {
        url += `&parentId=${parentId}`;
    }

    return url;
}
