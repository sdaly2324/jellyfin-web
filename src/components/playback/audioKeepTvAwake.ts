import { isAudiobook } from 'components/sleepTimer/sleepTimerService';
import Events from 'utils/events';

/** An audiobook holds the TV awake this long after the last remote press: left on overnight, its page could burn in. */
export const AUDIOBOOK_AWAKE_LIMIT = 60 * 60 * 1000;

interface AudioItem {
    Type?: string
    MediaType?: string
}

/** The parts of playbackManager this uses. */
export interface AwakePlaybackManager {
    getCurrentPlayer(): object | null
    /** The item the player is playing, or null before playback has stored it. */
    currentItem(player: object): AudioItem | null
}

interface TvAwakeConnection {
    playbackManager: AwakePlaybackManager
    /** Carries the mark; always on screen, so it counts on every page. */
    element: Pick<Element, 'setAttribute' | 'removeAttribute'>
    /** Where the remote's presses arrive. */
    input: Pick<EventTarget, 'addEventListener'>
}

/**
 * Keeps LG's screensaver off while audio plays, on any page: music for as long as it plays, an audiobook until
 * AUDIOBOOK_AWAKE_LIMIT after the last remote press. Our LG app (jellyfin-webos, keepTvAwake.js) refuses the
 * screensaver while an element marked data-keep-tv-awake shows and audio plays, so a pause needs nothing here. The
 * lyrics page has a mark of its own with no limit, and the TV itself stays awake for video.
 */
export function connectAudioTvAwake({ playbackManager, element, input }: TvAwakeConnection) {
    let player: object | null = null;
    let lastPressTime = Date.now();
    let limitTimer: ReturnType<typeof setTimeout> | undefined;

    function removeMark() {
        clearTimeout(limitTimer);
        element.removeAttribute('data-keep-tv-awake');
    }

    function updateMark() {
        removeMark();
        const item = player && playbackManager.currentItem(player);
        if (item?.MediaType !== 'Audio') return;

        if (isAudiobook(item)) {
            const timeLeft = lastPressTime + AUDIOBOOK_AWAKE_LIMIT - Date.now();
            if (timeLeft <= 0) return;
            limitTimer = setTimeout(removeMark, timeLeft);
        }
        element.setAttribute('data-keep-tv-awake', 'true');
    }

    function handlePress() {
        lastPressTime = Date.now();
        updateMark();
    }

    function bindToPlayer(newPlayer: object | null) {
        if (player) {
            Events.off(player, 'playbackstart', updateMark);
            Events.off(player, 'playbackstop', removeMark);
        }
        player = newPlayer;
        if (player) {
            Events.on(player, 'playbackstart', updateMark);
            Events.on(player, 'playbackstop', removeMark);
        }
        updateMark();
    }

    // Capturing: pages stop some key presses from bubbling.
    input.addEventListener('keydown', handlePress, { capture: true });
    input.addEventListener('click', handlePress, { capture: true });

    Events.on(playbackManager, 'playerchange', () => bindToPlayer(playbackManager.getCurrentPlayer()));
    bindToPlayer(playbackManager.getCurrentPlayer());
}
