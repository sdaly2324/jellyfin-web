import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Events from '../../utils/events';
import type { SleepTimerStore } from './sleepTimer';
import { connectSleepTimer, type SleepTimerPlaybackManager } from './sleepTimerService';

const MINUTE = 60 * 1000;
const TICKS_PER_SECOND = 10_000_000;

function createMemoryStore(initial: Record<string, string> = {}): SleepTimerStore {
    const values = { ...initial };
    return {
        getItem: (key) => (key in values ? values[key] : null),
        setItem: (key, value) => {
            values[key] = value;
        }
    };
}

interface FakePlayer {
    _mediaElement: { volume: number };
    _isFadingOut?: boolean;
}

function createPlayer(): FakePlayer {
    return { _mediaElement: { volume: 0.8 } };
}

describe('connectSleepTimer', () => {
    let clock: number;
    let player: FakePlayer;
    let isAudio: boolean;
    let isPaused: boolean;
    let playbackManager: SleepTimerPlaybackManager & { pause: ReturnType<typeof vi.fn>; seekRelative: ReturnType<typeof vi.fn> };

    const connect = (store = createMemoryStore({ sleepTimerEnabled: 'true', sleepTimerLengthMinutes: '15' })) =>
        connectSleepTimer({ playbackManager, now: () => clock, store });

    beforeEach(() => {
        vi.useFakeTimers();
        clock = 1_000_000;
        player = createPlayer();
        isAudio = true;
        isPaused = true;
        playbackManager = {
            getCurrentPlayer: () => player,
            isPlayingAudio: () => isAudio,
            paused: () => isPaused,
            pause: vi.fn(),
            seekRelative: vi.fn()
        };
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('starts the countdown when audio resumes', () => {
        const sleepTimer = connect();

        Events.trigger(player, 'unpause');

        expect(sleepTimer.getState().remainingMs).toBe(15 * MINUTE);
    });

    it('starts the countdown when audio playback starts', () => {
        const sleepTimer = connect();

        Events.trigger(player, 'playbackstart');

        expect(sleepTimer.getState().remainingMs).toBe(15 * MINUTE);
    });

    it('ignores video', () => {
        isAudio = false;
        const sleepTimer = connect();

        Events.trigger(player, 'unpause');

        expect(sleepTimer.getState().remainingMs).toBeNull();
    });

    it('stops the countdown when playback pauses', () => {
        const sleepTimer = connect();
        Events.trigger(player, 'unpause');

        Events.trigger(player, 'pause');

        expect(sleepTimer.getState().remainingMs).toBeNull();
    });

    it('keeps counting through a stop that moves on to the next item', () => {
        const sleepTimer = connect();
        Events.trigger(player, 'unpause');
        clock += 10 * MINUTE;

        Events.trigger(player, 'playbackstop', [{ NextItem: { Id: 'part2' } }]);
        Events.trigger(player, 'unpause');

        expect(sleepTimer.getState().remainingMs).toBe(5 * MINUTE);
    });

    it('stops the countdown on a stop with nothing after it', () => {
        const sleepTimer = connect();
        Events.trigger(player, 'unpause');

        Events.trigger(player, 'playbackstop', [{ NextItem: null }]);

        expect(sleepTimer.getState().remainingMs).toBeNull();
    });

    it('starts counting at once when it connects to audio that is already playing', () => {
        isPaused = false;

        const sleepTimer = connect();

        expect(sleepTimer.getState().remainingMs).toBe(15 * MINUTE);
    });

    it('checks the clock every second, pausing and rewinding 10 seconds when time is up', () => {
        connect();
        Events.trigger(player, 'unpause');

        clock += 15 * MINUTE;
        vi.advanceTimersByTime(1000);

        expect(playbackManager.pause).toHaveBeenCalledWith(player);
        expect(playbackManager.seekRelative).toHaveBeenCalledWith(-10 * TICKS_PER_SECOND, player);
    });

    it('checks the clock on every position update too', () => {
        connect();
        Events.trigger(player, 'unpause');

        clock += 15 * MINUTE;
        Events.trigger(player, 'timeupdate');

        expect(playbackManager.pause).toHaveBeenCalledTimes(1);
    });

    it('fades the element volume without the player saving it, then restores it', () => {
        connect();
        Events.trigger(player, 'unpause');

        clock += 15 * MINUTE - 5000;
        vi.advanceTimersByTime(1000);

        expect(player._mediaElement.volume).toBeCloseTo(0.4);
        expect(player._isFadingOut).toBe(true);

        clock += 5000;
        vi.advanceTimersByTime(1000);

        expect(player._mediaElement.volume).toBeCloseTo(0.8);
        expect(player._isFadingOut).toBe(false);
    });

    it('fades from the volume the fade started at, not the already-faded volume', () => {
        connect();
        Events.trigger(player, 'unpause');

        clock += 15 * MINUTE - 8000;
        vi.advanceTimersByTime(1000);
        clock += 4000;
        vi.advanceTimersByTime(1000);

        // 4 of 10 fade seconds left: 0.4 of the starting 0.8, not of the faded 0.64.
        expect(player._mediaElement.volume).toBeCloseTo(0.8 * 0.4);
    });

    it('moves to a new player and leaves the old one alone', () => {
        const sleepTimer = connect();
        const oldPlayer = player;
        player = createPlayer();

        Events.trigger(playbackManager, 'playerchange');
        Events.trigger(oldPlayer, 'unpause');

        expect(sleepTimer.getState().remainingMs).toBeNull();

        Events.trigger(player, 'unpause');

        expect(sleepTimer.getState().remainingMs).toBe(15 * MINUTE);
    });

    it('stops counting when the player goes away', () => {
        const sleepTimer = connect();
        Events.trigger(player, 'unpause');

        // @ts-expect-error no player
        player = null;
        Events.trigger(playbackManager, 'playerchange');

        expect(sleepTimer.getState().remainingMs).toBeNull();
    });
});
