import { appendLatePhotos, type VirtualSlidesSwiper } from './slideshowLatePhotos';

/** More photos are fetched once no more than this many are left after the one on screen: 100 s at 5 s a photo. */
export const MORE_PHOTOS_MARGIN = 20;

/** How many slides behind and ahead of the one on screen stay in memory. */
export const KEPT_SLIDE_COUNT = 20;

/** The part of a Swiper with virtual slides that a slideshow with no end needs. */
export interface SlideshowSwiper extends VirtualSlidesSwiper {
    activeIndex: number
    virtual: VirtualSlidesSwiper['virtual'] & {
        slides: unknown[]
        /** The rendered slides by index, pictures included; Swiper itself never empties it. */
        cache: Record<number, unknown>
    }
}

/**
 * Makes the function that keeps a shuffled slideshow from running out. Call it after every change of photo: near the
 * end it fetches more and adds them, one fetch at a time. A failed fetch is tried again at the next photo.
 * @param fetchMore Fetches more photos (`photoShuffleFastStart.ts`); undefined for a slideshow that isn't a shuffle.
 * @param latePhotosJoined Settles once the shuffle's second batch is in: until then the end only looks near.
 * @param currentSwiper Reads the slideshow's Swiper; null once the slideshow is closed.
 */
export function createMorePhotosLoader(
    fetchMore: (() => Promise<unknown[]>) | undefined,
    latePhotosJoined: Promise<void>,
    currentSwiper: () => SlideshowSwiper | null
): () => Promise<void> {
    let isLoading = false;

    function isNearEnd() {
        const swiper = currentSwiper();
        return !!swiper && !swiper.destroyed
            && swiper.virtual.slides.length - 1 - swiper.activeIndex <= MORE_PHOTOS_MARGIN;
    }

    return async function loadMorePhotos() {
        if (!fetchMore || isLoading) return;

        isLoading = true;
        try {
            await latePhotosJoined;
            if (isNearEnd()) await appendLatePhotos(fetchMore(), currentSwiper);
        } finally {
            isLoading = false;
        }
    };
}

/** Lets go of the slides far from the one on screen, so a slideshow running for hours does not fill the TV's memory. */
export function forgetDistantSlides(swiper: SlideshowSwiper) {
    for (const index of Object.keys(swiper.virtual.cache).map(Number)) {
        if (Math.abs(index - swiper.activeIndex) > KEPT_SLIDE_COUNT) delete swiper.virtual.cache[index];
    }
}
