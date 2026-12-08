import { SLEEP_TIMER_LENGTHS_MINUTES, type SleepTimer, type SleepTimerState } from './sleepTimer';

/** How long a press must be held to open the length menu instead of toggling. */
const LONG_PRESS_MS = 500;

const MENU_ID_OFF = 'off';

type Translate = (key: string, ...args: unknown[]) => string;

interface SleepTimerButtonOptions {
    /** Holds a `.material-icons` icon and a `.sleepTimerRemaining` label. */
    button: HTMLElement;
    sleepTimer: SleepTimer;
    translate: Translate;
    showMenu: (button: HTMLElement) => void;
}

function lengthName(minutes: number, translate: Translate) {
    if (minutes === 60) return translate('SleepTimerOneHour');
    if (minutes > 60) return translate('SleepTimerHours', minutes / 60);
    return translate('SleepTimerMinutes', minutes);
}

/** Minutes shown on the button: what is left while counting, else the chosen length. */
function displayMinutes({ remainingMs, lengthMinutes }: SleepTimerState) {
    return remainingMs === null ? lengthMinutes : Math.ceil(remainingMs / 60_000);
}

function render(button: HTMLElement, state: SleepTimerState, translate: Translate) {
    const icon = button.querySelector('.material-icons');
    icon?.classList.toggle('bedtime', state.isEnabled);
    icon?.classList.toggle('bedtime_off', !state.isEnabled);

    const label = button.querySelector('.sleepTimerRemaining');
    const minutes = displayMinutes(state);
    if (label) label.textContent = state.isEnabled ? String(minutes) : '';

    if (!state.isEnabled) {
        button.title = translate('SleepTimerOff');
    } else if (state.remainingMs === null) {
        button.title = translate('SleepTimerOn', minutes);
    } else {
        button.title = translate('SleepTimerRemaining', minutes);
    }
}

/**
 * Make `button` the sleep timer's control: a tap turns sleep on or off, a long
 * press (or right-click) opens the length menu. Returns a function that undoes
 * the binding.
 */
export function bindSleepTimerButton({ button, sleepTimer, translate, showMenu }: SleepTimerButtonOptions) {
    let longPressTimeout: ReturnType<typeof setTimeout> | undefined;
    /** A long press opened the menu; the click that ends that press is not a tap. */
    let isMenuOpenedByPress = false;

    const cancelLongPress = () => clearTimeout(longPressTimeout);

    function handlePointerDown() {
        isMenuOpenedByPress = false;
        cancelLongPress();
        longPressTimeout = setTimeout(() => {
            isMenuOpenedByPress = true;
            showMenu(button);
        }, LONG_PRESS_MS);
    }

    function handleClick() {
        cancelLongPress();
        if (isMenuOpenedByPress) {
            isMenuOpenedByPress = false;
            return;
        }
        sleepTimer.toggle();
    }

    function handleContextMenu(e: Event) {
        // Mobile browsers raise this on a long press too: keep their own menu away.
        e.preventDefault();
        if (isMenuOpenedByPress) return;

        cancelLongPress();
        showMenu(button);
    }

    const handlers: [string, (e: Event) => void][] = [
        ['pointerdown', handlePointerDown],
        ['pointerup', cancelLongPress],
        ['pointerleave', cancelLongPress],
        ['pointercancel', cancelLongPress],
        ['click', handleClick],
        ['contextmenu', handleContextMenu]
    ];
    for (const [type, handler] of handlers) button.addEventListener(type, handler);

    render(button, sleepTimer.getState(), translate);
    const unsubscribe = sleepTimer.onChange(state => render(button, state, translate));

    return () => {
        cancelLongPress();
        unsubscribe();
        for (const [type, handler] of handlers) button.removeEventListener(type, handler);
    };
}

export interface SleepTimerMenuItem {
    id: string;
    name: string;
    selected: boolean;
}

/**
 * The length menu: the offered lengths, "turn off" while sleep is on, and a line
 * saying when the last countdown actually paused playback and how late that was.
 */
export function sleepTimerMenu(state: SleepTimerState, translate: Translate, formatTime: (date: Date) => string) {
    const items: SleepTimerMenuItem[] = SLEEP_TIMER_LENGTHS_MINUTES.map(minutes => ({
        id: String(minutes),
        name: lengthName(minutes, translate),
        selected: state.isEnabled && state.lengthMinutes === minutes
    }));

    if (state.isEnabled) {
        items.push({ id: MENU_ID_OFF, name: translate('SleepTimerTurnOff'), selected: false });
    }

    const { lastExpiry } = state;
    const text = lastExpiry ?
        translate(
            'SleepTimerLastPause',
            formatTime(new Date(lastExpiry.firedAt)),
            Math.round((lastExpiry.firedAt - lastExpiry.dueAt) / 1000)
        ) :
        undefined;

    return {
        title: translate('SleepTimer'),
        text,
        items,
        apply(sleepTimer: SleepTimer, id: string) {
            if (id === MENU_ID_OFF) {
                if (sleepTimer.getState().isEnabled) sleepTimer.toggle();
                return;
            }
            sleepTimer.setLength(Number(id));
        }
    };
}
