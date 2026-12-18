import { describe, expect, test } from 'vitest';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { isAudioBookPlaceholder } from './audioBookPlaceholder';

describe('isAudioBookPlaceholder', () => {
    test('an audiobook the server marks as a placeholder ([MISSING] / [NO AUDIOBOOK] / [COMING ...])', () => {
        expect(isAudioBookPlaceholder({ Type: BaseItemKind.AudioBook, IsPlaceHolder: true })).toBe(true);
    });

    test('a real audiobook', () => {
        expect(isAudioBookPlaceholder({ Type: BaseItemKind.AudioBook })).toBe(false);
        expect(isAudioBookPlaceholder({ Type: BaseItemKind.AudioBook, IsPlaceHolder: false })).toBe(false);
    });

    test('a placeholder video keeps its old behavior (play, then the placeholder message)', () => {
        expect(isAudioBookPlaceholder({ Type: BaseItemKind.Movie, IsPlaceHolder: true })).toBe(false);
    });
});
