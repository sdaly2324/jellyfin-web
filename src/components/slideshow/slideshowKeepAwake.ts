import type { ScreenAwake } from './screenAwake';

/** How long one photo may stay up before the screen may turn off again: a still picture can burn into an OLED. */
export const STILL_PHOTO_LIMIT = 5 * 60 * 1000;

/**
 * Keeps a running slideshow on screen: no LG screensaver on the TV, no dimming and locking on a phone or computer.
 * Starts when a photo changes and ends when none has for STILL_PHOTO_LIMIT, so a paused or stuck slideshow, or a single
 * open photo, doesn't keep the screen on.
 * @param dialog The slideshow's dialog. Our LG app (jellyfin-webos, keepTvAwake.js) refuses the screensaver while an
 * element marked data-keep-tv-awake="without-music" shows.
 * @param screenAwake Every other screen.
 */
export function createSlideshowKeepAwake(
    dialog: Pick<Element, 'setAttribute' | 'removeAttribute'>,
    screenAwake: ScreenAwake
) {
    let limitTimer: ReturnType<typeof setTimeout> | undefined;

    function clear() {
        clearTimeout(limitTimer);
        dialog.removeAttribute('data-keep-tv-awake');
        screenAwake.release();
    }

    function markPhotoChange() {
        clearTimeout(limitTimer);
        dialog.setAttribute('data-keep-tv-awake', 'without-music');
        screenAwake.hold();
        limitTimer = setTimeout(clear, STILL_PHOTO_LIMIT);
    }

    return { markPhotoChange, clear };
}
