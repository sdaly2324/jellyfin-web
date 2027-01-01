/** Our Android app's page-to-app calls (jellyfin-android, nativeshell.js); other apps and older builds lack this one. */
interface ScreenAwakeShell {
    keepScreenOn?: (isOn: boolean) => void
}

interface ScreenAwakeEnvironment {
    shell?: ScreenAwakeShell
    /** Missing on a page that isn't https (or localhost), and in older browsers. */
    wakeLock?: Pick<WakeLock, 'request'>
    page: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>
}

export interface ScreenAwake {
    hold: () => void
    release: () => void
}

/**
 * Keeps a phone's or computer's screen from dimming and locking between hold() and release(): through our Android app
 * when it can, otherwise with the browser's Screen Wake Lock. Does nothing where neither exists.
 */
export function createScreenAwake({ shell, wakeLock, page }: ScreenAwakeEnvironment): ScreenAwake {
    let isHeld = false;
    let lock: Promise<WakeLockSentinel | null> | null = null;

    function requestLock() {
        // Refused on a low battery, for one: the screen then just turns off as usual.
        lock = wakeLock?.request('screen').catch(() => null) ?? null;
    }

    // The browser drops the lock whenever the page is hidden.
    function handleVisibilityChange() {
        if (page.visibilityState === 'visible') requestLock();
    }

    function hold() {
        if (isHeld) return;
        isHeld = true;
        if (shell?.keepScreenOn) {
            shell.keepScreenOn(true);
            return;
        }
        requestLock();
        page.addEventListener('visibilitychange', handleVisibilityChange);
    }

    function release() {
        if (!isHeld) return;
        isHeld = false;
        if (shell?.keepScreenOn) {
            shell.keepScreenOn(false);
            return;
        }
        page.removeEventListener('visibilitychange', handleVisibilityChange);
        void lock?.then(sentinel => sentinel?.release());
        lock = null;
    }

    return { hold, release };
}
