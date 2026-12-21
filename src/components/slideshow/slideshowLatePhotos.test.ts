import { describe, expect, it, vi } from 'vitest';
import { appendLatePhotos, type VirtualSlidesSwiper } from './slideshowLatePhotos';

const fakeSwiper = (destroyed = false): VirtualSlidesSwiper => ({ destroyed, virtual: { appendSlide: vi.fn() } });

describe('appendLatePhotos', () => {
    it('adds the late photos to the end of the running slideshow, in one go', async () => {
        const swiper = fakeSwiper();
        const late = [{ Id: 'a' }, { Id: 'b' }];

        await appendLatePhotos(Promise.resolve(late), () => swiper);

        expect(swiper.virtual.appendSlide).toHaveBeenCalledTimes(1);
        expect(swiper.virtual.appendSlide).toHaveBeenCalledWith(late);
    });

    it('does nothing for a slideshow given all its photos up front', async () => {
        const currentSwiper = vi.fn(() => fakeSwiper());

        await appendLatePhotos(undefined, currentSwiper);

        expect(currentSwiper).not.toHaveBeenCalled();
    });

    it('adds nothing when no photos came late', async () => {
        const swiper = fakeSwiper();

        await appendLatePhotos(Promise.resolve([]), () => swiper);

        expect(swiper.virtual.appendSlide).not.toHaveBeenCalled();
    });

    it('leaves a slideshow closed before the photos came alone', async () => {
        await expect(appendLatePhotos(Promise.resolve([{ Id: 'a' }]), () => null)).resolves.toBeUndefined();
    });

    it('leaves a destroyed swiper alone', async () => {
        const swiper = fakeSwiper(true);

        await appendLatePhotos(Promise.resolve([{ Id: 'a' }]), () => swiper);

        expect(swiper.virtual.appendSlide).not.toHaveBeenCalled();
    });

    it('looks for the slideshow when the photos arrive, not when it starts waiting', async () => {
        let answer: (photos: Array<{ Id: string }>) => void = () => undefined;
        const late = new Promise<Array<{ Id: string }>>(resolve => { answer = resolve; });
        let current: VirtualSlidesSwiper | null = fakeSwiper();
        const closedBeforeArrival = current;

        const waiting = appendLatePhotos(late, () => current);
        current = null;
        answer([{ Id: 'a' }]);
        await waiting;

        expect(closedBeforeArrival.virtual.appendSlide).not.toHaveBeenCalled();
    });

    it('never throws when the late photos fail to come', async () => {
        const swiper = fakeSwiper();

        await expect(appendLatePhotos(Promise.reject(new Error('gone')), () => swiper)).resolves.toBeUndefined();
        expect(swiper.virtual.appendSlide).not.toHaveBeenCalled();
    });
});
