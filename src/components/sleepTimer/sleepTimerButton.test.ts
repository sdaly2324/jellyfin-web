import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SleepTimer, type SleepTimerStore } from './sleepTimer';
import { bindSleepTimerButton, sleepTimerMenu } from './sleepTimerButton';

const MINUTE = 60 * 1000;

function createMemoryStore(initial: Record<string, string> = {}): SleepTimerStore {
    const values = { ...initial };
    return {
        getItem: (key) => (key in values ? values[key] : null),
        setItem: (key, value) => {
            values[key] = value;
        }
    };
}

/** Echoes the key and its arguments, so tests read which string was asked for. */
const translate = (key: string, ...args: unknown[]) => (args.length ? `${key}(${args.join(',')})` : key);
const formatTime = (date: Date) => `T${date.getTime()}`;

describe('sleep timer button', () => {
    let clock: number;
    let sleepTimer: SleepTimer;
    let button: HTMLButtonElement;
    let showMenu: ReturnType<typeof vi.fn>;
    let unbind: () => void;

    const createSleepTimer = (store = createMemoryStore()) =>
        new SleepTimer({
            now: () => clock,
            store,
            playback: { setFadeVolume: vi.fn(), restoreVolume: vi.fn(), pauseAndRewind: vi.fn() }
        });

    const bind = () => {
        unbind = bindSleepTimerButton({ button, sleepTimer, translate, showMenu });
    };

    const icon = () => button.querySelector('.material-icons') as HTMLElement;
    const label = () => button.querySelector('.sleepTimerRemaining') as HTMLElement;

    beforeEach(() => {
        vi.useFakeTimers();
        clock = 1_000_000;
        sleepTimer = createSleepTimer();
        showMenu = vi.fn();
        button = document.createElement('button');
        button.innerHTML = '<span class="material-icons bedtime_off"></span><span class="sleepTimerRemaining"></span>';
        document.body.appendChild(button);
    });

    afterEach(() => {
        unbind?.();
        button.remove();
        vi.useRealTimers();
    });

    describe('display', () => {
        it('shows the off icon and no minutes while sleep is off', () => {
            bind();

            expect(icon().classList.contains('bedtime_off')).toBe(true);
            expect(icon().classList.contains('bedtime')).toBe(false);
            expect(label().textContent).toBe('');
            expect(button.title).toBe('SleepTimerOff');
        });

        it('shows the chosen length while sleep is on but nothing plays', () => {
            sleepTimer.setLength(60);

            bind();

            expect(icon().classList.contains('bedtime')).toBe(true);
            expect(icon().classList.contains('bedtime_off')).toBe(false);
            expect(label().textContent).toBe('60');
            expect(button.title).toBe('SleepTimerOn(60)');
        });

        it('shows the minutes left, rounded up, while counting down', () => {
            sleepTimer.setLength(15);
            sleepTimer.handlePlay();
            clock += 4 * MINUTE + 30 * 1000;

            bind();

            expect(label().textContent).toBe('11');
            expect(button.title).toBe('SleepTimerRemaining(11)');
        });

        it('follows changes to the timer', () => {
            bind();

            sleepTimer.toggle();

            expect(label().textContent).toBe('30');
        });

        it('stops following the timer once unbound', () => {
            bind();
            unbind();

            sleepTimer.toggle();

            expect(label().textContent).toBe('');
        });
    });

    describe('tap and long press', () => {
        const pointer = (type: string) => button.dispatchEvent(new Event(type, { bubbles: true }));

        it('a tap toggles sleep', () => {
            bind();

            button.click();

            expect(sleepTimer.getState().isEnabled).toBe(true);
            expect(showMenu).not.toHaveBeenCalled();
        });

        it('holding the button for half a second opens the menu instead of toggling', () => {
            bind();

            pointer('pointerdown');
            vi.advanceTimersByTime(500);
            pointer('pointerup');
            button.click();

            expect(showMenu).toHaveBeenCalledTimes(1);
            expect(showMenu).toHaveBeenCalledWith(button);
            expect(sleepTimer.getState().isEnabled).toBe(false);
        });

        it('a short press is a tap', () => {
            bind();

            pointer('pointerdown');
            vi.advanceTimersByTime(300);
            pointer('pointerup');
            button.click();
            vi.advanceTimersByTime(500);

            expect(showMenu).not.toHaveBeenCalled();
            expect(sleepTimer.getState().isEnabled).toBe(true);
        });

        it.each(['pointerleave', 'pointercancel'])('%s cancels a long press', (cancelEvent) => {
            bind();

            pointer('pointerdown');
            pointer(cancelEvent);
            vi.advanceTimersByTime(500);

            expect(showMenu).not.toHaveBeenCalled();
        });

        it('only the click right after a long press is swallowed', () => {
            bind();
            pointer('pointerdown');
            vi.advanceTimersByTime(500);
            pointer('pointerup');
            button.click();

            button.click();

            expect(sleepTimer.getState().isEnabled).toBe(true);
        });

        it('a right-click or the system long-press menu opens the menu, without the browser menu', () => {
            bind();

            const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            button.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(true);
            expect(showMenu).toHaveBeenCalledTimes(1);
        });

        it('a long press that also raises the system menu opens the menu once', () => {
            bind();

            pointer('pointerdown');
            vi.advanceTimersByTime(500);
            button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));

            expect(showMenu).toHaveBeenCalledTimes(1);
        });

        it('stops reacting once unbound', () => {
            bind();
            unbind();

            button.click();
            button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));

            expect(sleepTimer.getState().isEnabled).toBe(false);
            expect(showMenu).not.toHaveBeenCalled();
        });
    });

    describe('menu', () => {
        it('offers the four lengths, marking none while sleep is off', () => {
            const menu = sleepTimerMenu(sleepTimer.getState(), translate, formatTime);

            expect(menu.title).toBe('SleepTimer');
            expect(menu.items).toEqual([
                { id: '15', name: 'SleepTimerMinutes(15)', selected: false },
                { id: '30', name: 'SleepTimerMinutes(30)', selected: false },
                { id: '60', name: 'SleepTimerOneHour', selected: false },
                { id: '240', name: 'SleepTimerHours(4)', selected: false }
            ]);
        });

        it('marks the chosen length and offers to turn sleep off while it is on', () => {
            sleepTimer.setLength(30);

            const menu = sleepTimerMenu(sleepTimer.getState(), translate, formatTime);

            expect(menu.items.find(item => item.selected)?.id).toBe('30');
            expect(menu.items.at(-1)).toEqual({ id: 'off', name: 'SleepTimerTurnOff', selected: false });
        });

        it('says nothing about the last pause when there has been none', () => {
            expect(sleepTimerMenu(sleepTimer.getState(), translate, formatTime).text).toBeUndefined();
        });

        it('says when the last pause happened and how late it was', () => {
            const store = createMemoryStore({ 'sleepTimerLastExpiry': JSON.stringify({ dueAt: 10_000, firedAt: 52_600 }) });

            const menu = sleepTimerMenu(createSleepTimer(store).getState(), translate, formatTime);

            expect(menu.text).toBe('SleepTimerLastPause(T52600,43)');
        });

        it('applies a chosen length', () => {
            const menu = sleepTimerMenu(sleepTimer.getState(), translate, formatTime);

            menu.apply(sleepTimer, '240');

            expect(sleepTimer.getState()).toMatchObject({ isEnabled: true, lengthMinutes: 240 });
        });

        it('turns sleep off', () => {
            sleepTimer.setLength(15);
            const menu = sleepTimerMenu(sleepTimer.getState(), translate, formatTime);

            menu.apply(sleepTimer, 'off');

            expect(sleepTimer.getState()).toMatchObject({ isEnabled: false, lengthMinutes: 15 });
        });
    });
});
