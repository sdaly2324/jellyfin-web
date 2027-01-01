import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Events from 'utils/events';

import { AUDIOBOOK_AWAKE_LIMIT, connectAudioTvAwake, type AwakePlaybackManager } from './audioKeepTvAwake';

const SONG = { Type: 'Audio', MediaType: 'Audio' };
const AUDIOBOOK = { Type: 'AudioBook', MediaType: 'Audio' };
const MOVIE = { Type: 'Movie', MediaType: 'Video' };

describe('connectAudioTvAwake', () => {
    let player: object;
    let currentPlayer: object | null;
    let currentItem: typeof SONG | null;
    let playbackManager: AwakePlaybackManager;
    let input: EventTarget;
    let mark: string | null;

    const start = (item: typeof SONG) => {
        currentItem = item;
        Events.trigger(player, 'playbackstart');
    };
    const stop = () => {
        currentItem = null;
        Events.trigger(player, 'playbackstop');
    };
    const press = () => input.dispatchEvent(new Event('keydown'));

    beforeEach(() => {
        vi.useFakeTimers();
        player = {};
        currentPlayer = player;
        currentItem = null;
        playbackManager = { getCurrentPlayer: () => currentPlayer, currentItem: () => currentItem };
        input = new EventTarget();
        mark = null;
        const element = {
            setAttribute: (_name: string, value: string) => {
                mark = value;
            },
            removeAttribute: () => {
                mark = null;
            }
        };
        connectAudioTvAwake({ playbackManager, element, input });
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('leaves the page unmarked while nothing plays, whatever is pressed', () => {
        press();
        expect(mark).toBeNull();
    });

    it('marks music with no time limit', () => {
        start(SONG);
        vi.advanceTimersByTime(10 * AUDIOBOOK_AWAKE_LIMIT);
        expect(mark).toBe('true');
    });

    it('takes the mark off when playback stops', () => {
        start(SONG);
        stop();
        expect(mark).toBeNull();
    });

    it('leaves video to the TV', () => {
        start(MOVIE);
        expect(mark).toBeNull();
    });

    it('marks an audiobook until the limit after the last press', () => {
        start(AUDIOBOOK);
        vi.advanceTimersByTime(AUDIOBOOK_AWAKE_LIMIT - 1);
        expect(mark).toBe('true');
        vi.advanceTimersByTime(1);
        expect(mark).toBeNull();
    });

    it('starts the audiobook limit again at every press, also after it ran out', () => {
        start(AUDIOBOOK);
        vi.advanceTimersByTime(AUDIOBOOK_AWAKE_LIMIT - 1);
        press();
        vi.advanceTimersByTime(AUDIOBOOK_AWAKE_LIMIT - 1);
        expect(mark).toBe('true');
        vi.advanceTimersByTime(1);
        expect(mark).toBeNull();
        press();
        expect(mark).toBe('true');
    });

    it('does not start the limit again when a book goes on to its next file', () => {
        start(AUDIOBOOK);
        vi.advanceTimersByTime(AUDIOBOOK_AWAKE_LIMIT - 1);
        stop();
        start(AUDIOBOOK);
        vi.advanceTimersByTime(1);
        expect(mark).toBeNull();
        stop();
        start(AUDIOBOOK);
        expect(mark).toBeNull();
    });

    it('drops an audiobook\'s limit when music follows it', () => {
        start(AUDIOBOOK);
        start(SONG);
        vi.advanceTimersByTime(AUDIOBOOK_AWAKE_LIMIT);
        expect(mark).toBe('true');
    });

    it('follows a change of player', () => {
        const oldPlayer = player;
        start(SONG);
        player = currentPlayer = {};
        currentItem = null;
        Events.trigger(playbackManager, 'playerchange');
        expect(mark).toBeNull();

        start(SONG);
        Events.trigger(oldPlayer, 'playbackstop');
        expect(mark).toBe('true');
    });
});
