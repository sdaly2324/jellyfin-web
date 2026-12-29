import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { describe, expect, it } from 'vitest';

import { CardShape } from 'components/cardbuilder/utils/shape';

import { getGenreCardOptions } from './genreCards';

describe('getGenreCardOptions', () => {
    it('shows albums as squares with their artist', () => {
        expect(getGenreCardOptions(CollectionType.Music)).toEqual({
            shape: CardShape.SquareOverflow, showParentTitle: true, showYear: false
        });
    });

    it('shows music videos the way the Suggestions tab does', () => {
        expect(getGenreCardOptions(CollectionType.Musicvideos)).toEqual({
            shape: CardShape.BackdropOverflow, showParentTitle: true, showYear: false, coverImage: true
        });
    });

    it('shows movies, shows and books as posters with their year', () => {
        for (const type of [CollectionType.Movies, CollectionType.Tvshows, CollectionType.Books, undefined]) {
            expect(getGenreCardOptions(type)).toEqual({
                shape: CardShape.PortraitOverflow, showParentTitle: false, showYear: true
            });
        }
    });
});
