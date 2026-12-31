import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import loading from 'components/loading/loading';
import { BETWEEN_VIDEOS_SPINNER_DELAY_MS, showPlaybackSpinner } from './playbackSpinner';

const isShown = () => !!document.querySelector('.mdlSpinnerActive');
const videoPlayer = { holdsLastFrame: true };

describe('showPlaybackSpinner', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        loading.hide();
        vi.useRealTimers();
    });

    it('waits from one video to the next', () => {
        showPlaybackSpinner('Video', videoPlayer);
        vi.advanceTimersByTime(BETWEEN_VIDEOS_SPINNER_DELAY_MS - 1);
        expect(isShown()).toBe(false);
        vi.advanceTimersByTime(1);
        expect(isShown()).toBe(true);
    });

    it('shows at once for the first video, when nothing is playing yet', () => {
        showPlaybackSpinner('Video', null);
        expect(isShown()).toBe(true);
    });

    it('shows at once after a player that does not keep its last picture', () => {
        showPlaybackSpinner('Video', {});
        expect(isShown()).toBe(true);
    });

    it('shows at once when the next item is not a video', () => {
        showPlaybackSpinner('Audio', videoPlayer);
        expect(isShown()).toBe(true);
    });
});
