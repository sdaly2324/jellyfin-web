import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';

import { CardShape } from 'components/cardbuilder/utils/shape';
import type { CardOptions } from 'types/cardOptions';

/** How a genre's row shows its items on a library's Genres tab. */
export function getGenreCardOptions(collectionType: CollectionType | undefined): CardOptions {
    switch (collectionType) {
        case CollectionType.Music:
            return { shape: CardShape.SquareOverflow, showParentTitle: true, showYear: false };
        case CollectionType.Musicvideos:
            return { shape: CardShape.BackdropOverflow, showParentTitle: true, showYear: false, coverImage: true };
        default:
            return { shape: CardShape.PortraitOverflow, showParentTitle: false, showYear: true };
    }
}
