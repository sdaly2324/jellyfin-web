import { describe, expect, it } from 'vitest';
import { MAX_STRETCH, stretchLimit } from './slideshowStretch';

describe('stretchLimit', () => {
    it('lets a photo grow to twice its size, no further (past ~2x old photos turn blocky)', () => {
        expect(MAX_STRETCH).toBe(2);
        expect(stretchLimit(200, 150)).toEqual({ maxWidth: '400px', maxHeight: '300px' });
    });

    it('limits each side by its own size', () => {
        expect(stretchLimit(1280, 960)).toEqual({ maxWidth: '2560px', maxHeight: '1920px' });
        expect(stretchLimit(960, 1280)).toEqual({ maxWidth: '1920px', maxHeight: '2560px' });
    });

    it.each([[0, 0], [0, 150], [200, 0], [NaN, 150]])('sets no limit for a photo with no size yet (%s x %s)', (width, height) => {
        expect(stretchLimit(width, height)).toBeNull();
    });
});
