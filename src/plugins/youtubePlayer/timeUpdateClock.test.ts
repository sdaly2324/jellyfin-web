import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimeUpdateClock } from './timeUpdateClock';

describe('TimeUpdateClock', () => {
    let tick: ReturnType<typeof vi.fn>;
    let clock: TimeUpdateClock;

    beforeEach(() => {
        vi.useFakeTimers();
        tick = vi.fn();
        clock = new TimeUpdateClock(tick);
    });

    afterEach(() => {
        clock.stop();
        vi.useRealTimers();
    });

    it('ticks every 500 ms once started', () => {
        clock.start();
        expect(tick).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1500);
        expect(tick).toHaveBeenCalledTimes(3);
    });

    it('never ticks while paused (a paused trailer reported progress twice a second, ~6,000 reports, 2026-12-15)', () => {
        clock.start();
        vi.advanceTimersByTime(500);
        clock.pause();
        tick.mockClear();
        vi.advanceTimersByTime(60_000);
        expect(tick).not.toHaveBeenCalled();
    });

    it('ticks at once on resume, then every 500 ms again', () => {
        clock.start();
        clock.pause();
        clock.resume();
        expect(tick).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1000);
        expect(tick).toHaveBeenCalledTimes(3);
    });

    it('runs one timer however often it is started or resumed', () => {
        clock.start();
        clock.start();
        clock.resume();
        tick.mockClear();
        vi.advanceTimersByTime(500);
        expect(tick).toHaveBeenCalledTimes(1);
    });

    it('a resume that never paused still runs one timer', () => {
        clock.start();
        clock.resume();
        clock.resume();
        tick.mockClear();
        vi.advanceTimersByTime(1000);
        expect(tick).toHaveBeenCalledTimes(2);
    });

    it('stops for good on stop', () => {
        clock.start();
        clock.stop();
        vi.advanceTimersByTime(5000);
        expect(tick).not.toHaveBeenCalled();
    });

    it('pause and stop before start do nothing', () => {
        clock.pause();
        clock.stop();
        vi.advanceTimersByTime(5000);
        expect(tick).not.toHaveBeenCalled();
    });

    it('survives repeated pause and resume', () => {
        clock.start();
        for (let i = 0; i < 5; i++) {
            clock.pause();
            vi.advanceTimersByTime(2000);
            clock.resume();
        }
        expect(tick).toHaveBeenCalledTimes(5);
        vi.advanceTimersByTime(500);
        expect(tick).toHaveBeenCalledTimes(6);
    });
});
