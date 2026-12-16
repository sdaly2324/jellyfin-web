const TICK_MS = 500;

/**
 * The YouTube player's 'timeupdate' ticks; playbackManager sends a progress report to the server for each one. It runs
 * only while the video plays: the interval used to run until the trailer ended or was stopped, so a paused trailer
 * reported progress twice a second (a TV left paused sent ~6,000 reports in 50 minutes, 2026-12-15).
 */
export class TimeUpdateClock {
    private readonly tick: () => void;
    private timer: ReturnType<typeof setInterval> | null = null;

    constructor(tick: () => void) {
        this.tick = tick;
    }

    /** Playback began: tick every 500 ms. */
    start() {
        if (this.timer) return;
        this.timer = setInterval(this.tick, TICK_MS);
    }

    /** Playback resumed: tick at once, so the position updates without waiting, then every 500 ms. */
    resume() {
        this.tick();
        this.start();
    }

    pause() {
        this.stop();
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }
}
