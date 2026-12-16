import { describe, expect, it } from 'vitest';
import { parseSlideshowTransition, SLIDESHOW_TRANSITIONS, swiperTransitionOptions } from './slideshowTransition';

describe('parseSlideshowTransition', () => {
    it.each(['slide', 'fade', 'none'])('keeps the saved value %s', (value) => {
        expect(parseSlideshowTransition(value)).toBe(value);
    });

    it.each([null, undefined, '', 'Fade', 'zoom', 'cube'])('falls back to slide for %s', (value) => {
        expect(parseSlideshowTransition(value)).toBe('slide');
    });
});

describe('swiperTransitionOptions', () => {
    it('slides as the slideshow always has', () => {
        expect(swiperTransitionOptions('slide')).toEqual({ effect: 'slide', speed: 240 });
    });

    it('cross-fades, the old photo fading out while the new one fades in', () => {
        expect(swiperTransitionOptions('fade')).toEqual({ effect: 'fade', speed: 800, fadeEffect: { crossFade: true } });
    });

    it('cuts straight to the next photo, in 1 ms rather than 0 so autoplay keeps going', () => {
        // Autoplay pauses on each change and resumes on the browser's transitionend, which a 0 ms CSS transition never
        // fires: at speed 0 the slideshow cut once and then stood still (seen 2026-12-15).
        expect(swiperTransitionOptions('none')).toEqual({ effect: 'slide', speed: 1 });
    });

    it('lists every transition the options cover, slide first (the default)', () => {
        expect(SLIDESHOW_TRANSITIONS).toEqual(['slide', 'fade', 'none']);
        for (const transition of SLIDESHOW_TRANSITIONS) {
            expect(swiperTransitionOptions(transition).effect).toMatch(/^(slide|fade)$/);
        }
    });
});
