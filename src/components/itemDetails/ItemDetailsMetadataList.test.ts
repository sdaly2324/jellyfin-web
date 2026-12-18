import { describe, expect, test, vi } from 'vitest';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { PersonKind } from '@jellyfin/sdk/lib/generated-client/models/person-kind';
import { getLabel, getMetadataItems } from './ItemDetailsMetadataList';

// hoisted above the imports by vitest
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('components/router/appRouter', () => ({ appRouter: { getRouteUrl: () => '#' } }));
vi.mock('elements/emby-button/LinkButton', () => ({ default: () => null }));

const book = {
    Type: BaseItemKind.AudioBook,
    People: [
        { Id: 'a', Name: 'Steven Erikson', Type: PersonKind.Author },
        { Id: 'n', Name: 'Ralph Lister', Type: PersonKind.Narrator },
        { Id: 'm', Name: 'Michael Page', Type: PersonKind.Narrator }
    ]
};

describe('Narrator row (Sean, 2026-12-18)', () => {
    test('lists the narrators of an audiobook', () => {
        expect(getMetadataItems(PersonKind.Narrator, book)).toEqual([
            { Id: 'n', Name: 'Ralph Lister' }, { Id: 'm', Name: 'Michael Page' }
        ]);
    });

    test('labelled Narrator, or Narrators for several', () => {
        expect(getLabel(PersonKind.Narrator, 1)).toBe('Narrator');
        expect(getLabel(PersonKind.Narrator, 2)).toBe('Narrators');
    });

    test('no narrators: no row', () => {
        expect(getMetadataItems(PersonKind.Narrator, { Type: BaseItemKind.AudioBook, People: [] })).toEqual([]);
    });

    test('the Author row is unchanged', () => {
        expect(getMetadataItems(PersonKind.Author, book)).toEqual([{ Id: 'a', Name: 'Steven Erikson' }]);
    });
});
