/** How the photo slideshow changes from one photo to the next (the "Photo Slideshow Transition" display setting). */
export type SlideshowTransition = 'slide' | 'fade' | 'none';

/** Every transition, the default first. */
export const SLIDESHOW_TRANSITIONS: readonly SlideshowTransition[] = ['slide', 'fade', 'none'];

/** The saved setting as a transition; anything unknown (never saved, an older build's value) is the default, slide. */
export function parseSlideshowTransition(value: string | null | undefined): SlideshowTransition {
    return SLIDESHOW_TRANSITIONS.find((transition) => transition === value) ?? 'slide';
}

/** The Swiper options that give a transition. */
export function swiperTransitionOptions(transition: SlideshowTransition) {
    switch (transition) {
        case 'fade':
            // crossFade: the old photo fades out while the new one fades in; without it the new photo fades in over the
            // old one, which shows through around a photo of another shape.
            return { effect: 'fade', speed: 800, fadeEffect: { crossFade: true } };
        case 'none':
            // 1 ms, not 0: autoplay pauses on each change and resumes on the browser's transitionend, which a 0 ms CSS
            // transition never fires, so at 0 the slideshow cut once and then stood still.
            return { effect: 'slide', speed: 1 };
        default:
            // The slideshow's speed before the setting existed.
            return { effect: 'slide', speed: 240 };
    }
}
