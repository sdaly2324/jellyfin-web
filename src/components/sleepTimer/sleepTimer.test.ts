import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SleepTimer, type SleepTimerPlayback, type SleepTimerStore } from './sleepTimer';

const MINUTE = 60 * 1000;

function createMemoryStore(initial: Record<string, string> = {}): SleepTimerStore & { values: Record<string, string> } {
    const values = { ...initial };
    return {
        values,
        getItem: (key) => (key in values ? values[key] : null),
        setItem: (key, value) => {
            values[key] = value;
        }
    };
}

function createPlayback(): SleepTimerPlayback & { calls: string[] } {
    const calls: string[] = [];
    return {
        calls,
        setFadeVolume: vi.fn((fraction: number) => {
            calls.push(`fade:${fraction.toFixed(2)}`);
        }),
        restoreVolume: vi.fn(() => {
            calls.push('restore');
        }),
        pauseAndRewind: vi.fn((seconds: number) => {
            calls.push(`pause:${seconds}`);
        })
    };
}

describe('SleepTimer', () => {
    let clock: number;
    let store: ReturnType<typeof createMemoryStore>;
    let playback: ReturnType<typeof createPlayback>;

    const createTimer = () => new SleepTimer({ now: () => clock, store, playback });

    beforeEach(() => {
        clock = 1_000_000;
        store = createMemoryStore();
        playback = createPlayback();
    });

    describe('settings', () => {
        it('starts off with a 30 minute length when nothing is saved', () => {
            const state = createTimer().getState();

            expect(state.isEnabled).toBe(false);
            expect(state.lengthMinutes).toBe(30);
            expect(state.remainingMs).toBeNull();
        });

        it('toggles on and off and saves the choice', () => {
            const timer = createTimer();

            timer.toggle();
            expect(timer.getState().isEnabled).toBe(true);
            expect(store.values['sleepTimerEnabled']).toBe('true');

            timer.toggle();
            expect(timer.getState().isEnabled).toBe(false);
            expect(store.values['sleepTimerEnabled']).toBe('false');
        });

        it('restores the saved on/off state and length', () => {
            store = createMemoryStore({ 'sleepTimerEnabled': 'true', 'sleepTimerLengthMinutes': '240' });

            const state = createTimer().getState();

            expect(state.isEnabled).toBe(true);
            expect(state.lengthMinutes).toBe(240);
        });

        it('ignores a saved length that is not one of the offered lengths', () => {
            store = createMemoryStore({ 'sleepTimerLengthMinutes': '7' });

            expect(createTimer().getState().lengthMinutes).toBe(30);
        });

        it('choosing a length saves it and turns sleep on', () => {
            const timer = createTimer();

            timer.setLength(15);

            expect(timer.getState()).toMatchObject({ isEnabled: true, lengthMinutes: 15 });
            expect(store.values['sleepTimerLengthMinutes']).toBe('15');
            expect(store.values['sleepTimerEnabled']).toBe('true');
        });

        it('rejects a length that is not offered', () => {
            const timer = createTimer();

            expect(() => timer.setLength(7)).toThrowError();
            expect(timer.getState().lengthMinutes).toBe(30);
        });
    });

    describe('countdown', () => {
        const createEnabledTimer = (lengthMinutes = 30) => {
            const timer = createTimer();
            timer.setLength(lengthMinutes);
            return timer;
        };

        it('does not run while sleep is off', () => {
            const timer = createTimer();

            timer.handlePlay();

            expect(timer.getState().remainingMs).toBeNull();
        });

        it('starts at full length when playback starts', () => {
            const timer = createEnabledTimer(15);

            timer.handlePlay();

            expect(timer.getState().remainingMs).toBe(15 * MINUTE);
        });

        it('counts down by the clock', () => {
            const timer = createEnabledTimer(15);
            timer.handlePlay();

            clock += 4 * MINUTE;

            expect(timer.getState().remainingMs).toBe(11 * MINUTE);
        });

        it('stops when playback pauses', () => {
            const timer = createEnabledTimer();
            timer.handlePlay();

            timer.handlePause();

            expect(timer.getState().remainingMs).toBeNull();
        });

        it('restarts at full length when playback resumes after a pause', () => {
            const timer = createEnabledTimer(15);
            timer.handlePlay();
            clock += 10 * MINUTE;
            timer.handlePause();

            clock += 1 * MINUTE;
            timer.handlePlay();

            expect(timer.getState().remainingMs).toBe(15 * MINUTE);
        });

        it('restarts at full length when playback starts again after a stop', () => {
            const timer = createEnabledTimer(15);
            timer.handlePlay();
            clock += 10 * MINUTE;
            timer.handleStop({ hasNextItem: false });

            timer.handlePlay();

            expect(timer.getState().remainingMs).toBe(15 * MINUTE);
        });

        it('keeps counting when the player moves on to the next file of the queue', () => {
            const timer = createEnabledTimer(15);
            timer.handlePlay();
            clock += 10 * MINUTE;

            timer.handleStop({ hasNextItem: true });
            timer.handlePlay();

            expect(timer.getState().remainingMs).toBe(5 * MINUTE);
        });

        it('ignores a repeated play event while already playing', () => {
            const timer = createEnabledTimer(15);
            timer.handlePlay();
            clock += 10 * MINUTE;

            timer.handlePlay();

            expect(timer.getState().remainingMs).toBe(5 * MINUTE);
        });

        it('starts counting when sleep is turned on during playback', () => {
            const timer = createTimer();
            timer.handlePlay();
            clock += 10 * MINUTE;

            timer.toggle();

            expect(timer.getState().remainingMs).toBe(30 * MINUTE);
        });

        it('does not start counting when sleep is turned on while paused', () => {
            const timer = createTimer();

            timer.toggle();

            expect(timer.getState().remainingMs).toBeNull();
        });

        it('clears the countdown when sleep is turned off', () => {
            const timer = createEnabledTimer();
            timer.handlePlay();

            timer.toggle();

            expect(timer.getState().remainingMs).toBeNull();
        });

        it('restarts with the new length when a length is chosen during playback', () => {
            const timer = createEnabledTimer(15);
            timer.handlePlay();
            clock += 10 * MINUTE;

            timer.setLength(60);

            expect(timer.getState().remainingMs).toBe(60 * MINUTE);
        });
    });

    describe('fade and expiry', () => {
        const SECOND = 1000;

        const createPlayingTimer = (lengthMinutes = 15) => {
            const timer = createTimer();
            timer.setLength(lengthMinutes);
            timer.handlePlay();
            return timer;
        };

        it('leaves the volume alone before the last 10 seconds', () => {
            const timer = createPlayingTimer();
            clock += 15 * MINUTE - 11 * SECOND;

            timer.tick();

            expect(playback.calls).toEqual([]);
        });

        it('fades the volume down over the last 10 seconds', () => {
            const timer = createPlayingTimer();
            clock += 15 * MINUTE - 10 * SECOND;
            timer.tick();
            clock += 5 * SECOND;
            timer.tick();
            clock += 4 * SECOND;
            timer.tick();

            expect(playback.calls).toEqual(['fade:1.00', 'fade:0.50', 'fade:0.10']);
        });

        it('pauses, rewinds 10 seconds, then restores the volume when time is up', () => {
            const timer = createPlayingTimer();
            clock += 15 * MINUTE;

            timer.tick();

            expect(playback.calls).toEqual(['pause:10', 'restore']);
            expect(timer.getState().remainingMs).toBeNull();
        });

        it('expires straight away, without a fade, when the check comes late', () => {
            const timer = createPlayingTimer();
            clock += 20 * MINUTE;

            timer.tick();

            expect(playback.calls).toEqual(['pause:10', 'restore']);
        });

        it('expires only once', () => {
            const timer = createPlayingTimer();
            clock += 15 * MINUTE;
            timer.tick();

            clock += 1 * SECOND;
            timer.tick();

            expect(playback.calls).toEqual(['pause:10', 'restore']);
        });

        it('does nothing on a check while no countdown is running', () => {
            const timer = createTimer();

            timer.tick();

            expect(playback.calls).toEqual([]);
        });

        it('starts a full countdown on the next play after it fired', () => {
            const timer = createPlayingTimer();
            clock += 15 * MINUTE;
            timer.tick();
            timer.handlePause();

            clock += 30 * MINUTE;
            timer.handlePlay();

            expect(timer.getState().remainingMs).toBe(15 * MINUTE);
        });

        it.each([
            ['the listener pauses', (timer: SleepTimer) => timer.handlePause()],
            ['sleep is turned off', (timer: SleepTimer) => timer.toggle()],
            ['a new length is chosen', (timer: SleepTimer) => timer.setLength(60)]
        ])('restores the volume when %s during the fade', (_label, act) => {
            const timer = createPlayingTimer();
            clock += 15 * MINUTE - 5 * SECOND;
            timer.tick();

            act(timer);

            expect(playback.calls).toEqual(['fade:0.50', 'restore']);
        });

        it('does not touch the volume on a pause outside the fade', () => {
            const timer = createPlayingTimer();

            timer.handlePause();

            expect(playback.calls).toEqual([]);
        });

        it('records when it was due and when it actually fired', () => {
            const timer = createPlayingTimer();
            const dueAt = clock + 15 * MINUTE;
            clock = dueAt + 42 * SECOND;

            timer.tick();

            expect(timer.getState().lastExpiry).toEqual({ dueAt, firedAt: dueAt + 42 * SECOND });
            expect(JSON.parse(store.values['sleepTimerLastExpiry'])).toEqual({ dueAt, firedAt: dueAt + 42 * SECOND });
        });

        it('reads back the saved firing record', () => {
            store = createMemoryStore({ 'sleepTimerLastExpiry': JSON.stringify({ dueAt: 5, firedAt: 7 }) });

            expect(createTimer().getState().lastExpiry).toEqual({ dueAt: 5, firedAt: 7 });
        });

        it('treats an unreadable firing record as none', () => {
            store = createMemoryStore({ 'sleepTimerLastExpiry': '{not json' });

            expect(createTimer().getState().lastExpiry).toBeNull();
        });
    });

    describe('change listeners', () => {
        it('tells listeners about every change', () => {
            const timer = createTimer();
            const listener = vi.fn();
            timer.onChange(listener);

            timer.toggle();
            timer.handlePlay();
            timer.tick();

            expect(listener).toHaveBeenCalledTimes(3);
            expect(listener).toHaveBeenLastCalledWith(timer.getState());
        });

        it('stops telling a listener once it unsubscribes', () => {
            const timer = createTimer();
            const listener = vi.fn();
            const unsubscribe = timer.onChange(listener);

            unsubscribe();
            timer.toggle();

            expect(listener).not.toHaveBeenCalled();
        });
    });
});
