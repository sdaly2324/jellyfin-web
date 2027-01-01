import { describe, expect, it, vi } from 'vitest';
import { KEPT_SLIDE_COUNT, MORE_PHOTOS_MARGIN, createMorePhotosLoader, forgetDistantSlides, type SlideshowSwiper } from './slideshowMorePhotos';

const photos = (count: number, prefix = 'p') => Array.from({ length: count }, (_, i) => ({ Id: `${prefix}${i}` }));

/** A Swiper holding `count` photos, showing the one at `activeIndex`; appendSlide really adds, as Swiper's does. */
function fakeSwiper(count: number, activeIndex: number) {
    const slides: unknown[] = photos(count);
    const swiper: SlideshowSwiper = {
        activeIndex,
        virtual: { slides, cache: {}, appendSlide: vi.fn((more: unknown[]) => { slides.push(...more); }) }
    };
    return swiper;
}

const nearEnd = () => fakeSwiper(100, 100 - 1 - MORE_PHOTOS_MARGIN);
const settled = () => Promise.resolve();

describe('createMorePhotosLoader', () => {
    it('fetches nothing while plenty of photos are left', async () => {
        const fetchMore = vi.fn(() => Promise.resolve(photos(5)));
        const swiper = fakeSwiper(100, 100 - 2 - MORE_PHOTOS_MARGIN);

        await createMorePhotosLoader(fetchMore, settled(), () => swiper)();

        expect(fetchMore).not.toHaveBeenCalled();
    });

    it('adds more photos to the end when the slideshow nears it', async () => {
        const swiper = nearEnd();
        const more = photos(5, 'q');

        await createMorePhotosLoader(() => Promise.resolve(more), settled(), () => swiper)();

        expect(swiper.virtual.slides).toHaveLength(105);
        expect(swiper.virtual.slides.slice(-5)).toEqual(more);
    });

    it('does nothing for a slideshow that is not a shuffle', async () => {
        const swiper = nearEnd();

        await createMorePhotosLoader(undefined, settled(), () => swiper)();

        expect(swiper.virtual.slides).toHaveLength(100);
    });

    it('waits for the second batch first: on photo 31 of the first 50 the end is not near', async () => {
        const swiper = nearEnd();
        const fetchMore = vi.fn(() => Promise.resolve(photos(5)));
        let join: () => void = () => undefined;
        const secondBatchJoined = new Promise<void>(resolve => {
            join = resolve;
        });
        const load = createMorePhotosLoader(fetchMore, secondBatchJoined, () => swiper);

        const loading = load();
        swiper.virtual.slides.push(...photos(5000, 'rest'));
        join();
        await loading;

        expect(fetchMore).not.toHaveBeenCalled();
    });

    it('asks once at a time, however many photos pass meanwhile', async () => {
        const swiper = nearEnd();
        let answer: (more: unknown[]) => void = vi.fn();
        const fetchMore = vi.fn(() => new Promise<unknown[]>(resolve => {
            answer = resolve;
        }));
        const load = createMorePhotosLoader(fetchMore, settled(), () => swiper);

        const first = load();
        await load();
        await load();
        expect(fetchMore).toHaveBeenCalledTimes(1);

        answer(photos(5));
        await first;
    });

    it('tries again on a later photo when a fetch failed', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const swiper = nearEnd();
        const fetchMore = vi.fn().mockRejectedValueOnce(new Error('network down')).mockResolvedValue(photos(5));
        const load = createMorePhotosLoader(fetchMore, settled(), () => swiper);

        await load();
        expect(swiper.virtual.slides).toHaveLength(100);
        await load();

        expect(swiper.virtual.slides).toHaveLength(105);
        warn.mockRestore();
    });

    it('leaves a closed slideshow alone', async () => {
        const fetchMore = vi.fn(() => Promise.resolve(photos(5)));

        await createMorePhotosLoader(fetchMore, settled(), () => null)();

        expect(fetchMore).not.toHaveBeenCalled();
    });
});

describe('forgetDistantSlides', () => {
    it('lets go of the photos far from the one on screen, so a long slideshow does not fill the memory', () => {
        const swiper = fakeSwiper(1000, 500);
        for (let i = 0; i <= 501; i++) swiper.virtual.cache[i] = {};

        forgetDistantSlides(swiper);

        expect(Object.keys(swiper.virtual.cache).map(Number)[0]).toBe(500 - KEPT_SLIDE_COUNT);
        expect(Object.keys(swiper.virtual.cache)).toHaveLength(KEPT_SLIDE_COUNT + 2);
    });
});
