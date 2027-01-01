import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTvAwakeMarker, STILL_PHOTO_LIMIT } from './slideshowKeepTvAwake';

/** The part of an element the mark uses, as jellyfin-webos' keepTvAwake.js reads it. */
function fakeDialog() {
    const attributes = new Map<string, string>();
    return {
        setAttribute: (name: string, value: string) => { attributes.set(name, value); },
        removeAttribute: (name: string) => { attributes.delete(name); },
        mark: () => attributes.get('data-keep-tv-awake')
    };
}

describe('createTvAwakeMarker', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('leaves a photo that just stays open unmarked', () => {
        const dialog = fakeDialog();
        createTvAwakeMarker(dialog);
        expect(dialog.mark()).toBeUndefined();
    });

    it('marks the slideshow as needing no music once a photo changes', () => {
        const dialog = fakeDialog();
        createTvAwakeMarker(dialog).markPhotoChange();
        expect(dialog.mark()).toBe('without-music');
    });

    it('drops the mark when one photo stays up for the limit', () => {
        const dialog = fakeDialog();
        createTvAwakeMarker(dialog).markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT - 1);
        expect(dialog.mark()).toBe('without-music');
        vi.advanceTimersByTime(1);
        expect(dialog.mark()).toBeUndefined();
    });

    it('counts the limit from the latest photo', () => {
        const dialog = fakeDialog();
        const marker = createTvAwakeMarker(dialog);
        marker.markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT - 1);
        marker.markPhotoChange();
        vi.advanceTimersByTime(STILL_PHOTO_LIMIT - 1);
        expect(dialog.mark()).toBe('without-music');
    });

    it('drops the mark and its timer when the slideshow closes', () => {
        const dialog = fakeDialog();
        const marker = createTvAwakeMarker(dialog);
        marker.markPhotoChange();
        marker.clear();
        expect(dialog.mark()).toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
    });
});
