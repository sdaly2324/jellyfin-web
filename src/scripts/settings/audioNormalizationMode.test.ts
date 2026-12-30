import { describe, expect, it } from 'vitest';

import { audioNormalizationMode } from './audioNormalizationMode';

describe('audioNormalizationMode', () => {
    it('is Off on a device that never chose, so music plays at its own level', () => {
        expect(audioNormalizationMode(null)).toBe('Off');
        expect(audioNormalizationMode(undefined)).toBe('Off');
        expect(audioNormalizationMode('')).toBe('Off');
    });

    it.each([ 'Off', 'TrackGain', 'AlbumGain' ])('keeps a saved choice of %s', savedMode => {
        expect(audioNormalizationMode(savedMode)).toBe(savedMode);
    });
});
