import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import loading from './loading';

const isShown = () => !!document.querySelector('.mdlSpinnerActive');

describe('loading.showAfter', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        loading.hide();
        vi.useRealTimers();
    });

    it('shows the spinner only once the wait has lasted that long', () => {
        loading.showAfter(3000);
        vi.advanceTimersByTime(2999);
        expect(isShown()).toBe(false);
        vi.advanceTimersByTime(1);
        expect(isShown()).toBe(true);
    });

    it('never shows it when the wait ends first', () => {
        loading.showAfter(3000);
        vi.advanceTimersByTime(1000);
        loading.hide();
        vi.advanceTimersByTime(5000);
        expect(isShown()).toBe(false);
    });

    it('counts from the latest call', () => {
        loading.showAfter(3000);
        vi.advanceTimersByTime(2000);
        loading.showAfter(3000);
        vi.advanceTimersByTime(2000);
        expect(isShown()).toBe(false);
    });
});
