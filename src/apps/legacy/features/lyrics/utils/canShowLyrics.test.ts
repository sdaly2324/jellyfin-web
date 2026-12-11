import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { describe, expect, it } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import { canShowLyrics } from './canShowLyrics';

describe('canShowLyrics', () => {
    it('is true for a song with lyrics', () => {
        expect(canShowLyrics({ Type: BaseItemKind.Audio, HasLyrics: true } as ItemDto)).toBe(true);
    });

    it('is true for an audiobook with lyrics (a read-along .lrc sidecar)', () => {
        expect(canShowLyrics({ Type: BaseItemKind.AudioBook, HasLyrics: true } as ItemDto)).toBe(true);
    });

    it('is false for a song or an audiobook without lyrics', () => {
        expect(canShowLyrics({ Type: BaseItemKind.Audio, HasLyrics: false } as ItemDto)).toBe(false);
        expect(canShowLyrics({ Type: BaseItemKind.AudioBook } as ItemDto)).toBe(false);
    });

    it('is false for other item types, even with HasLyrics set', () => {
        expect(canShowLyrics({ Type: BaseItemKind.Episode, HasLyrics: true } as ItemDto)).toBe(false);
        expect(canShowLyrics({ Type: BaseItemKind.MusicVideo, HasLyrics: true } as ItemDto)).toBe(false);
        expect(canShowLyrics({ HasLyrics: true } as ItemDto)).toBe(false);
    });

    it('is false when nothing is playing', () => {
        expect(canShowLyrics(null)).toBe(false);
        expect(canShowLyrics(undefined)).toBe(false);
    });
});
