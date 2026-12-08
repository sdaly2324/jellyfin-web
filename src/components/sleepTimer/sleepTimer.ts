/**
 * Sleep timer for audio (audiobooks): pause playback a set time after it starts.
 *
 * Sleep mode is a standing setting, not a one-shot timer. While it is on, every
 * play or resume starts the countdown again at full length, so a listener who
 * wakes up and presses play gets another full period.
 *
 * This class knows nothing of the page or the player: the clock, the storage and
 * the playback actions are passed in, so it can be tested with a fake clock.
 * sleepTimerService.ts wires it to the app's player.
 */

export const SLEEP_TIMER_LENGTHS_MINUTES = [15, 30, 60, 240] as const;

const DEFAULT_LENGTH_MINUTES = 30;

/** The volume fades out over the last stretch, then playback pauses. */
const FADE_MS = 10 * 1000;
/** On pause, step back by the fade so the words faded out are heard again. */
const REWIND_SECONDS = FADE_MS / 1000;

const STORE_KEY_ENABLED = 'sleepTimerEnabled';
const STORE_KEY_LENGTH_MINUTES = 'sleepTimerLengthMinutes';
const STORE_KEY_LAST_EXPIRY = 'sleepTimerLastExpiry';

export interface SleepTimerStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

/** What the timer does to the player. */
export interface SleepTimerPlayback {
    /** Scale the playing volume to a fraction of the listener's volume (0-1). */
    setFadeVolume(fraction: number): void;
    /** Put the listener's own volume back after a fade. */
    restoreVolume(): void;
    /** Pause, then step back so the words lost in the fade are heard again. */
    pauseAndRewind(seconds: number): void;
}

/**
 * When the last countdown was due to end and when the pause actually happened.
 * A gap shows the device ran the check late (a throttled background page).
 */
export interface SleepTimerExpiry {
    dueAt: number;
    firedAt: number;
}

export interface SleepTimerState {
    isEnabled: boolean;
    lengthMinutes: number;
    /** Time left in the running countdown; null when none is running. */
    remainingMs: number | null;
    lastExpiry: SleepTimerExpiry | null;
}

type SleepTimerListener = (state: SleepTimerState) => void;

interface SleepTimerOptions {
    now: () => number;
    store: SleepTimerStore;
    playback: SleepTimerPlayback;
}

function isOfferedLength(minutes: number) {
    return (SLEEP_TIMER_LENGTHS_MINUTES as readonly number[]).includes(minutes);
}

function parseExpiry(saved: string | null): SleepTimerExpiry | null {
    if (!saved) return null;

    try {
        const { dueAt, firedAt } = JSON.parse(saved);
        return typeof dueAt === 'number' && typeof firedAt === 'number' ? { dueAt, firedAt } : null;
    } catch {
        return null;
    }
}

export class SleepTimer {
    private readonly now: () => number;
    private readonly store: SleepTimerStore;
    private readonly playback: SleepTimerPlayback;
    private readonly listeners = new Set<SleepTimerListener>();
    private isEnabled: boolean;
    private lengthMinutes: number;
    private lastExpiry: SleepTimerExpiry | null;
    private isPlaying = false;
    private isFading = false;
    /** Clock time the running countdown ends; null when none is running. */
    private deadline: number | null = null;

    constructor({ now, store, playback }: SleepTimerOptions) {
        this.now = now;
        this.store = store;
        this.playback = playback;
        this.isEnabled = store.getItem(STORE_KEY_ENABLED) === 'true';
        this.lastExpiry = parseExpiry(store.getItem(STORE_KEY_LAST_EXPIRY));

        const savedLength = Number(store.getItem(STORE_KEY_LENGTH_MINUTES));
        this.lengthMinutes = isOfferedLength(savedLength) ? savedLength : DEFAULT_LENGTH_MINUTES;
    }

    getState(): SleepTimerState {
        return {
            isEnabled: this.isEnabled,
            lengthMinutes: this.lengthMinutes,
            remainingMs: this.deadline === null ? null : Math.max(0, this.deadline - this.now()),
            lastExpiry: this.lastExpiry
        };
    }

    /** Returns a function that unsubscribes the listener. */
    onChange(listener: SleepTimerListener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    /**
     * Check the countdown against the clock. Called often (every second and on
     * every position update); a late call still pauses, just without the fade.
     */
    tick() {
        if (this.deadline === null) return;

        const remainingMs = this.deadline - this.now();

        if (remainingMs <= 0) {
            this.expire(this.deadline);
        } else if (remainingMs <= FADE_MS) {
            this.isFading = true;
            this.playback.setFadeVolume(remainingMs / FADE_MS);
        }

        this.notify();
    }

    toggle() {
        this.setEnabled(!this.isEnabled);
        this.restartCountdown();
    }

    /** Choosing a length means the listener wants sleep on. */
    setLength(minutes: number) {
        if (!isOfferedLength(minutes)) {
            throw new Error(`Sleep timer length ${minutes} is not one of ${SLEEP_TIMER_LENGTHS_MINUTES.join(', ')}`);
        }

        this.lengthMinutes = minutes;
        this.store.setItem(STORE_KEY_LENGTH_MINUTES, String(minutes));
        this.setEnabled(true);
        this.restartCountdown();
    }

    /**
     * Playback started or resumed. Only a start from paused or stopped restarts
     * the countdown: players repeat play events while already playing.
     */
    handlePlay() {
        if (this.isPlaying) return;

        this.isPlaying = true;
        this.restartCountdown();
    }

    handlePause() {
        this.isPlaying = false;
        this.restartCountdown();
    }

    /**
     * Playback of one item ended. When the queue moves straight on to the next
     * item (the next file of a multi-file book) the listener did not press play,
     * so the countdown carries on.
     */
    handleStop({ hasNextItem }: { hasNextItem: boolean }) {
        if (hasNextItem) return;

        this.handlePause();
    }

    private setEnabled(isEnabled: boolean) {
        this.isEnabled = isEnabled;
        this.store.setItem(STORE_KEY_ENABLED, String(isEnabled));
    }

    /** Full length while sleep is on and audio is playing; otherwise none. */
    private restartCountdown() {
        this.endFade();
        this.deadline = this.isEnabled && this.isPlaying ? this.now() + this.lengthMinutes * 60 * 1000 : null;
        this.notify();
    }

    private expire(dueAt: number) {
        this.isPlaying = false;
        this.deadline = null;

        // Pause before the volume comes back, or the last words play at full volume.
        // Restore even when a late check skipped the fade: it is harmless then.
        this.playback.pauseAndRewind(REWIND_SECONDS);
        this.isFading = false;
        this.playback.restoreVolume();

        this.lastExpiry = { dueAt, firedAt: this.now() };
        this.store.setItem(STORE_KEY_LAST_EXPIRY, JSON.stringify(this.lastExpiry));
    }

    private endFade() {
        if (!this.isFading) return;

        this.isFading = false;
        this.playback.restoreVolume();
    }

    private notify() {
        const state = this.getState();
        for (const listener of this.listeners) listener(state);
    }
}
