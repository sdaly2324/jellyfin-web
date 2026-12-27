import { describe, expect, it } from 'vitest';

import { stepsBackTo } from './stepsBackTo';

const ALBUM = '/details?id=album&serverId=server';

describe('stepsBackTo', () => {
    it('is 1 when the lyrics were opened from the page', () => {
        expect(stepsBackTo(ALBUM, [ALBUM, '/home'])).toBe(1);
    });

    it('knows the page by its item, whatever else its address holds', () => {
        expect(stepsBackTo(ALBUM, ['/details?id=album&context=music&serverId=server'])).toBe(1);
    });

    it('looks past the Now Playing and lyrics pages, which have nothing to show any more', () => {
        expect(stepsBackTo(ALBUM, ['/queue', ALBUM])).toBe(2);
        expect(stepsBackTo(ALBUM, ['/queue', '/lyrics', '/queue', ALBUM])).toBe(4);
    });

    it('is null when another page is in between: going back would skip it', () => {
        expect(stepsBackTo(ALBUM, ['/home', ALBUM])).toBeNull();
        expect(stepsBackTo(ALBUM, ['/details?id=other&serverId=server', ALBUM])).toBeNull();
        expect(stepsBackTo(ALBUM, ['/list?id=album', ALBUM])).toBeNull();
    });

    it('is null when the page was never visited', () => {
        expect(stepsBackTo(ALBUM, [])).toBeNull();
        expect(stepsBackTo(ALBUM, ['/queue'])).toBeNull();
    });
});
