import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createScreenAwake } from './screenAwake';

class FakePage extends EventTarget {
    visibilityState: DocumentVisibilityState = 'visible';
    show(state: DocumentVisibilityState) {
        this.visibilityState = state;
        this.dispatchEvent(new Event('visibilitychange'));
    }
}

const settle = () => new Promise(resolve => setTimeout(resolve));

describe('createScreenAwake', () => {
    let page: FakePage;
    let releaseLock: ReturnType<typeof vi.fn>;
    let request: ReturnType<typeof vi.fn>;
    const browser = () => createScreenAwake({ wakeLock: { request } as unknown as WakeLock, page: page as unknown as Document });

    beforeEach(() => {
        page = new FakePage();
        releaseLock = vi.fn(() => Promise.resolve());
        request = vi.fn(() => Promise.resolve({ release: releaseLock }));
    });

    it('asks the browser once, however often it is held', () => {
        const awake = browser();
        awake.hold();
        awake.hold();
        expect(request.mock.calls).toEqual([['screen']]);
    });

    it('lets the screen turn off again on release', async () => {
        const awake = browser();
        awake.hold();
        awake.release();
        await settle();
        expect(releaseLock).toHaveBeenCalledTimes(1);
    });

    it('asks again when the page comes back: the browser dropped the lock while it was hidden', () => {
        browser().hold();
        page.show('hidden');
        expect(request).toHaveBeenCalledTimes(1);
        page.show('visible');
        expect(request).toHaveBeenCalledTimes(2);
    });

    it('does not ask again once released', () => {
        const awake = browser();
        awake.hold();
        awake.release();
        page.show('visible');
        expect(request).toHaveBeenCalledTimes(1);
    });

    it('carries on when the browser refuses', async () => {
        request.mockRejectedValue(new Error('low battery'));
        const awake = browser();
        awake.hold();
        awake.release();
        await settle();
        expect(releaseLock).not.toHaveBeenCalled();
    });

    it('goes through our Android app when it can, not the browser', () => {
        const keepScreenOn = vi.fn();
        const awake = createScreenAwake({ shell: { keepScreenOn }, wakeLock: { request } as unknown as WakeLock, page: page as unknown as Document });
        awake.hold();
        awake.hold();
        awake.release();
        expect(keepScreenOn.mock.calls).toEqual([[true], [false]]);
        expect(request).not.toHaveBeenCalled();
    });

    it('does nothing where neither exists', () => {
        const awake = createScreenAwake({ page: page as unknown as Document });
        expect(() => {
            awake.hold();
            awake.release();
        }).not.toThrow();
    });
});
