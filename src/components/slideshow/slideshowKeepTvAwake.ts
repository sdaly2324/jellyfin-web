/** How long one photo may stay up before the TV's screensaver is allowed again: a still picture can burn into an OLED. */
export const STILL_PHOTO_LIMIT = 5 * 60 * 1000;

/**
 * Keeps LG's screensaver off a running slideshow. Our LG app (jellyfin-webos, keepTvAwake.js) refuses it while an
 * element marked data-keep-tv-awake="without-music" shows. The mark goes on when a photo changes and comes off when
 * none has for STILL_PHOTO_LIMIT, so a paused or stuck slideshow, or a single open photo, doesn't hold the TV awake.
 * @param element The slideshow's dialog.
 */
export function createTvAwakeMarker(element: Pick<Element, 'setAttribute' | 'removeAttribute'>) {
    let limitTimer: ReturnType<typeof setTimeout> | undefined;

    function clear() {
        clearTimeout(limitTimer);
        element.removeAttribute('data-keep-tv-awake');
    }

    function markPhotoChange() {
        clearTimeout(limitTimer);
        element.setAttribute('data-keep-tv-awake', 'without-music');
        limitTimer = setTimeout(clear, STILL_PHOTO_LIMIT);
    }

    return { markPhotoChange, clear };
}
