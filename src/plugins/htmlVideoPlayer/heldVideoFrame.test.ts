import { beforeEach, describe, expect, it, vi } from 'vitest';
import { holdVideoFrame, releaseHeldVideoFrame } from './heldVideoFrame';

const drawImage = vi.fn();

const makeVideo = (props: Record<string, unknown> = {}) => {
    const container = document.createElement('div');
    const video = document.createElement('video');
    container.append(video);
    const defaults = { readyState: 2, videoWidth: 1920, videoHeight: 1080, clientWidth: 960 };
    for (const [name, value] of Object.entries({ ...defaults, ...props })) {
        Object.defineProperty(video, name, { value, configurable: true });
    }
    return video;
};
const heldFrames = (video: HTMLVideoElement) => video.parentNode!.querySelectorAll('.heldVideoFrame');

beforeEach(() => {
    drawImage.mockReset();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as null);
});

describe('holdVideoFrame', () => {
    it('puts the current picture over the video, no bigger than the screen shows it', () => {
        const video = makeVideo();
        video.style.objectFit = 'cover';

        const held = holdVideoFrame(video);

        expect(video.nextSibling).toBe(held);
        expect([held?.width, held?.height]).toEqual([960, 540]);
        expect(held?.style.objectFit).toBe('cover');
        expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 960, 540);
    });

    it('replaces an older held picture', () => {
        const video = makeVideo();
        holdVideoFrame(video);
        const newest = holdVideoFrame(video);

        expect([...heldFrames(video)]).toEqual([newest]);
    });

    it('holds nothing when the video has no picture, and leaves an older one up', () => {
        const video = makeVideo();
        const older = holdVideoFrame(video);
        Object.defineProperty(video, 'readyState', { value: 0, configurable: true });

        expect(holdVideoFrame(video)).toBeNull();
        expect([...heldFrames(video)]).toEqual([older]);
    });

    it('holds nothing while the video plays in picture in picture, where it would flash in the main window', () => {
        const video = makeVideo();
        Object.defineProperty(document, 'pictureInPictureElement', { value: video, configurable: true });
        const held = holdVideoFrame(video);
        Reflect.deleteProperty(document, 'pictureInPictureElement');
        expect(held).toBeNull();

        const safariVideo = makeVideo({ webkitPresentationMode: 'picture-in-picture' });
        expect(holdVideoFrame(safariVideo)).toBeNull();
        expect(heldFrames(safariVideo)).toHaveLength(0);
    });

    it('holds nothing when the browser refuses to copy the picture', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        drawImage.mockImplementation(() => {
            throw new Error('refused');
        });
        const video = makeVideo();

        expect(holdVideoFrame(video)).toBeNull();
        expect(heldFrames(video)).toHaveLength(0);
    });
});

describe('releaseHeldVideoFrame', () => {
    it('waits for the next video\'s first picture', () => {
        let onFrame: () => void = () => undefined;
        const video = makeVideo({
            requestVideoFrameCallback: (callback: () => void) => {
                onFrame = callback;
            }
        });
        holdVideoFrame(video);

        releaseHeldVideoFrame(video);
        expect(heldFrames(video)).toHaveLength(1);

        onFrame();
        expect(heldFrames(video)).toHaveLength(0);
    });

    it('releases at once when no picture will come or none can be reported', () => {
        const audioOnly = makeVideo({ requestVideoFrameCallback: () => undefined });
        holdVideoFrame(audioOnly);
        Object.defineProperty(audioOnly, 'videoWidth', { value: 0, configurable: true });
        releaseHeldVideoFrame(audioOnly);
        expect(heldFrames(audioOnly)).toHaveLength(0);

        const oldBrowser = makeVideo();
        holdVideoFrame(oldBrowser);
        releaseHeldVideoFrame(oldBrowser);
        expect(heldFrames(oldBrowser)).toHaveLength(0);
    });
});
