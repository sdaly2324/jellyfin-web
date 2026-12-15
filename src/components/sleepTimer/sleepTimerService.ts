import Events from '../../utils/events';
import { SleepTimer, type SleepTimerPlayback, type SleepTimerStore } from './sleepTimer';

/** How often the countdown is checked against the clock, besides every position update. */
const TICK_INTERVAL_MS = 1000;
const TICKS_PER_SECOND = 10_000_000;

/** The html audio player's internals the fade relies on (plugins/htmlAudioPlayer/plugin.js). */
interface MediaPlayer {
    _mediaElement?: { volume: number };
    /**
     * Set by the audio player's own stop fade. While it is set the player does not
     * save element volume changes as the listener's volume, nor report positions.
     */
    _isFadingOut?: boolean;
}

/** The parts of playbackManager the sleep timer uses. */
export interface SleepTimerPlaybackManager {
    getCurrentPlayer(): MediaPlayer | null;
    /**
     * The item the player is playing, or null before playback has stored it. Never
     * isPlayingAudio here: on 'playerchange' a new player is already playing but its
     * stream info is not stored yet, and isPlayingAudio throws (Play Trailer, 2026-12-15).
     */
    currentItem(player: MediaPlayer): { Type?: string } | null;
    paused(player: MediaPlayer): boolean;
    pause(player: MediaPlayer): void;
    seekRelative(offsetTicks: number, player: MediaPlayer): void;
}

/** The sleep timer, and its button on Now Playing, are for audiobooks only: never music, video or trailers. */
export function isAudiobook(item: { Type?: string } | null | undefined): boolean {
    return item?.Type === 'AudioBook';
}

interface PlaybackStopState {
    NextItem?: unknown;
}

interface SleepTimerConnection {
    playbackManager: SleepTimerPlaybackManager;
    now: () => number;
    store: SleepTimerStore;
}

/**
 * Create the sleep timer and keep it fed with the current player's events, for
 * as long as the app runs. Only audiobooks count: a sleep timer left on must not
 * pause a movie, a trailer or music.
 */
export function connectSleepTimer({ playbackManager, now, store }: SleepTimerConnection): SleepTimer {
    let player: MediaPlayer | null = null;
    let volumeBeforeFade: number | null = null;

    const playback: SleepTimerPlayback = {
        setFadeVolume(fraction) {
            const element = player?._mediaElement;
            if (!player || !element) return;

            volumeBeforeFade ??= element.volume;
            player._isFadingOut = true;
            element.volume = volumeBeforeFade * fraction;
        },
        restoreVolume() {
            const element = player?._mediaElement;
            if (!player || !element || volumeBeforeFade === null) return;

            element.volume = volumeBeforeFade;
            player._isFadingOut = false;
            volumeBeforeFade = null;
        },
        pauseAndRewind(seconds) {
            if (!player) return;

            playbackManager.pause(player);
            playbackManager.seekRelative(-seconds * TICKS_PER_SECOND, player);
        }
    };

    const sleepTimer = new SleepTimer({ now, store, playback });

    const isPlayingAudiobook = () => player !== null && isAudiobook(playbackManager.currentItem(player));

    function handlePlay() {
        if (isPlayingAudiobook()) sleepTimer.handlePlay();
    }

    function handlePause() {
        sleepTimer.handlePause();
    }

    function handlePlaybackStop(_e: unknown, state?: PlaybackStopState) {
        sleepTimer.handleStop({ hasNextItem: Boolean(state?.NextItem) });
    }

    function handleTimeUpdate() {
        sleepTimer.tick();
    }

    function bindToPlayer(newPlayer: MediaPlayer | null) {
        if (player) {
            Events.off(player, 'unpause', handlePlay);
            Events.off(player, 'playbackstart', handlePlay);
            Events.off(player, 'pause', handlePause);
            Events.off(player, 'playbackstop', handlePlaybackStop);
            Events.off(player, 'timeupdate', handleTimeUpdate);
        }

        // A countdown belongs to the player that started it.
        sleepTimer.handlePause();
        player = newPlayer;
        volumeBeforeFade = null;
        if (!player) return;

        Events.on(player, 'unpause', handlePlay);
        Events.on(player, 'playbackstart', handlePlay);
        Events.on(player, 'pause', handlePause);
        Events.on(player, 'playbackstop', handlePlaybackStop);
        Events.on(player, 'timeupdate', handleTimeUpdate);

        if (!playbackManager.paused(player)) handlePlay();
    }

    Events.on(playbackManager, 'playerchange', () => bindToPlayer(playbackManager.getCurrentPlayer()));
    bindToPlayer(playbackManager.getCurrentPlayer());

    setInterval(() => sleepTimer.tick(), TICK_INTERVAL_MS);

    return sleepTimer;
}
