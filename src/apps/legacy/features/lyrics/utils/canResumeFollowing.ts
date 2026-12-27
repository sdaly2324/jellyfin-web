import { AutoScroll } from '../constants/autoScroll';

/**
 * Whether the lyrics page offers "Back to current line": the user scrolled, so the page stopped following playback,
 * and the lyrics have times to follow.
 */
export function canResumeFollowing(autoScroll: AutoScroll, isDynamicLyric: boolean): boolean {
    return isDynamicLyric && autoScroll === AutoScroll.NoScroll;
}
