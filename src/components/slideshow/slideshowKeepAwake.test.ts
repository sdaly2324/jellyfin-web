import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSlideshowKeepAwake, STILL_PHOTO_LIMIT } from './slideshowKeepAwake';

/** The part of an element the mark uses, as jellyfin-webos' keepTvAwake.js reads it. */
function fakeDialog() {
    const attributes = new Map<string, string>();
    return {
        setAttribute: (name: string, value: string) => { attributes.set(name, value); },
        removeAttribute: (name: string) => { attributes.delete(name); },
        mark: () => attributes.get('data-keep-tv-awake')
    };
}

function fakeScreen() {
    let isOn = false;
    return {
        hold: () => { isOn = true; },
        release: () => { isOn = false; },
        isHeld: () => isOn
    };
}

describe('createSlideshowKeepAwake', () => {
    let dialog: ReturnType<typeof fakeDialog>;
    let screen: ReturnType<typeof fakeScreen>;
    let keepAwake: ReturnType<typeof createSlideshowKeepAwake>;

    const expectAwake = (isAwake: boolean) => {
        expect(dialog.mark()).toBe(isAwake ? 'without-music' : undefined);
        expect(screen.isHeld()).toBe(isAwake);
    };

    beforeEach(() => {
        vi.useFakeTimers();
        dialog = fakeDialog();
        screen = fakeScreen();
        keepAwake = createSlideshowKeepAwake(dialog, screen);
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('lets the screen turn off on a photo that just stays open', () => {
        expectAwake(false);
    });

    it('keeps the TV and the screen awake once a photo changes, music or not', () => {
        keepAwake.markPhotoChange();
        expectAwake(true);
    });

    it('stops when one photo stays up for the limit', () => {
        keepAwake.markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT - 1);
        expectAwake(true);
        vi.advanceTimersByTime(1);
        expectAwake(false);
    });

    it('starts again when photos change again after the limit', () => {
        keepAwake.markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT);
        keepAwake.markPhotoChange();
        expectAwake(true);
    });

    it('counts the limit from the latest photo', () => {
        keepAwake.markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT - 1);
        keepAwake.markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT - 1);
        expectAwake(true);
    });

    it('stops, timer included, when the slideshow closes', () => {
        keepAwake.markPhotoChange();
        keepAwake.clear();
        expectAwake(false);
        expect(vi.getTimerCount()).toBe(0);
    });
});
