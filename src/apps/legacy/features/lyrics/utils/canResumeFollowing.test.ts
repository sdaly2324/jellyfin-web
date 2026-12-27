import { describe, expect, it } from 'vitest';

import { AutoScroll } from '../constants/autoScroll';
import { canResumeFollowing } from './canResumeFollowing';

describe('canResumeFollowing', () => {
    it('is true once a scroll stopped timed lyrics from following playback', () => {
        expect(canResumeFollowing(AutoScroll.NoScroll, true)).toBe(true);
    });

    it('is false while the page follows playback', () => {
        expect(canResumeFollowing(AutoScroll.Smooth, true)).toBe(false);
        expect(canResumeFollowing(AutoScroll.Instant, true)).toBe(false);
    });

    it('is false for lyrics without times: there is no current line to go back to', () => {
        expect(canResumeFollowing(AutoScroll.NoScroll, false)).toBe(false);
    });
});
