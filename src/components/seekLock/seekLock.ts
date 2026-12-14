/**
 * The seek lock: while on, the Now Playing page ignores touches on its timeline
 * and turns off the chapter buttons, so a stray tap can't jump through an
 * audiobook. Starts locked; the choice is kept per device.
 */

/** Stored value: 'true' or 'false'. Anything else reads as locked. */
const STORE_KEY = 'seekLocked';

/** Put on the timeline's container while locked; the stylesheet makes its slider ignore touches. */
export const SEEK_LOCKED_CLASS = 'seekLocked';

export interface SeekLockStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

type SeekLockListener = (isLocked: boolean) => void;

export class SeekLock {
    private readonly store: SeekLockStore;
    private readonly listeners = new Set<SeekLockListener>();
    private locked: boolean;

    constructor(store: SeekLockStore) {
        this.store = store;
        this.locked = store.getItem(STORE_KEY) !== 'false';
    }

    isLocked() {
        return this.locked;
    }

    toggle() {
        this.locked = !this.locked;
        this.store.setItem(STORE_KEY, String(this.locked));
        for (const listener of this.listeners) listener(this.locked);
    }

    onChange(listener: SeekLockListener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
}

interface SeekLockButtonOptions {
    /** Holds a `.material-icons` icon. */
    button: HTMLElement;
    seekLock: SeekLock;
    translate: (key: string) => string;
    /** Wraps the timeline slider. */
    sliderContainer: HTMLElement;
    /** Buttons that jump the position (chapter list, previous/next chapter). */
    seekButtons: HTMLButtonElement[];
}

function render({ button, translate, sliderContainer, seekButtons }: SeekLockButtonOptions, isLocked: boolean) {
    const icon = button.querySelector('.material-icons');
    icon?.classList.toggle('lock', isLocked);
    icon?.classList.toggle('lock_open', !isLocked);
    button.title = translate(isLocked ? 'SeekLockOn' : 'SeekLockOff');

    sliderContainer.classList.toggle(SEEK_LOCKED_CLASS, isLocked);
    for (const seekButton of seekButtons) seekButton.disabled = isLocked;
}

/**
 * Make `button` the seek lock's control: a tap locks or unlocks, and the page
 * follows the lock. Returns a function that undoes the binding.
 */
export function bindSeekLockButton(options: SeekLockButtonOptions) {
    const { button, seekLock } = options;

    function handleClick() {
        seekLock.toggle();
    }

    button.addEventListener('click', handleClick);
    render(options, seekLock.isLocked());
    const unsubscribe = seekLock.onChange(isLocked => render(options, isLocked));

    return () => {
        unsubscribe();
        button.removeEventListener('click', handleClick);
    };
}
