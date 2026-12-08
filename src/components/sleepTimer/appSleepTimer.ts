import { playbackManager } from '../playback/playbackmanager';
import { connectSleepTimer } from './sleepTimerService';

/**
 * The app's one sleep timer. index.jsx loads this at startup, so the countdown
 * keeps running whichever page is open and with the screen off; the Now Playing
 * button only shows and changes it.
 */
export const appSleepTimer = connectSleepTimer({
    playbackManager,
    now: () => Date.now(),
    store: window.localStorage
});
