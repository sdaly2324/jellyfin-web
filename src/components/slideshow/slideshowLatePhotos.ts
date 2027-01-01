/** The part of a Swiper with virtual slides that late photos need. */
export interface VirtualSlidesSwiper {
    destroyed?: boolean
    /** Whether a change of photo is under way. */
    animating?: boolean
    once?: (event: 'transitionEnd', handler: () => void) => void
    virtual: {
        appendSlide: (slides: unknown[]) => void
    }
}

/**
 * Adds photos that arrive after the slideshow opened (the rest of a shuffled library,
 * `components/playback/photoShuffleFastStart.ts`) to its end.
 * @param latePhotos The photos still on their way; undefined for a slideshow given all its photos up front.
 * @param currentSwiper Reads the slideshow's Swiper when the photos arrive; null once the slideshow is closed.
 */
export async function appendLatePhotos(
    latePhotos: Promise<unknown[]> | undefined,
    currentSwiper: () => VirtualSlidesSwiper | null
): Promise<void> {
    if (!latePhotos) return;

    let photos: unknown[];
    try {
        photos = await latePhotos;
    } catch (error) {
        // The slideshow carries on with what it has.
        console.warn('[slideshow] late photos never came', error);
        return;
    }

    const swiper = currentSwiper();
    if (!photos.length || !swiper || swiper.destroyed) return;

    // Appending redraws the slides; in the middle of a fade that ends it without the transitionend autoplay waits for.
    if (swiper.animating) {
        await new Promise<void>(resolve => {
            swiper.once?.('transitionEnd', resolve);
        });
        if (swiper.destroyed) return;
    }

    swiper.virtual.appendSlide(photos);
}
