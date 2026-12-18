import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import type { NameGuidPair } from '@jellyfin/sdk/lib/generated-client/models/name-guid-pair';
import { PersonKind } from '@jellyfin/sdk/lib/generated-client/models/person-kind';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import globalize from 'lib/globalize';

// The rows' label and entries, kept apart from ItemDetailsMetadataList.tsx so tests can import them
// without the router and button chain (scrollManager -> layoutManager needs a started app).

export function getLabel(type: BaseItemKind | PersonKind, itemCount: number): string | null {
    switch (type) {
        case PersonKind.Author:
            return globalize.translate(itemCount > 1 ? 'Authors' : 'Author');
        case PersonKind.Narrator:
            return globalize.translate(itemCount > 1 ? 'Narrators' : 'Narrator');
        case PersonKind.Creator:
            return globalize.translate(itemCount > 1 ? 'Creators' : 'Creator');
        case PersonKind.Director:
            return globalize.translate(itemCount > 1 ? 'Directors' : 'Director');
        case PersonKind.Writer:
            return globalize.translate(itemCount > 1 ? 'Writers' : 'Writer');
        case BaseItemKind.Studio:
            return globalize.translate(itemCount > 1 ? 'Studios' : 'Studio');
        case BaseItemKind.Genre:
            return globalize.translate(itemCount > 1 ? 'Genres' : 'Genre');
    }

    return null;
}

export function getMetadataItems(type: BaseItemKind | PersonKind, item: BaseItemDto): NameGuidPair[] | null {
    switch (type) {
        case PersonKind.Author:
        case PersonKind.Narrator:
        case PersonKind.Creator:
        case PersonKind.Director:
        case PersonKind.Writer:
            return item.People?.filter(person => person.Type === type).map(person => ({ Id: person.Id, Name: person.Name })) ?? null;
        case BaseItemKind.Studio:
            if (item.Type === BaseItemKind.BoxSet || item.Type === BaseItemKind.Playlist) {
                return null;
            }
            return item.Studios ?? null;
        case BaseItemKind.Genre:
            return item.GenreItems ?? null;
    }

    return null;
}
