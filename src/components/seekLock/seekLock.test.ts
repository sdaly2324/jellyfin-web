import { describe, expect, it, vi } from 'vitest';
import { bindSeekLockButton, SeekLock, type SeekLockStore } from './seekLock';

function createMemoryStore(initial: Record<string, string> = {}) {
    const values: Record<string, string> = { ...initial };
    const store: SeekLockStore = {
        getItem: (key) => (key in values ? values[key] : null),
        setItem: (key, value) => {
            values[key] = value;
        }
    };
    return { store, values };
}

/** Echoes the key, so tests read which string was asked for. */
const translate = (key: string) => key;

function createPage() {
    const button = document.createElement('button');
    button.innerHTML = '<span class="material-icons lock"></span>';
    const sliderContainer = document.createElement('div');
    const previousChapter = document.createElement('button');
    const nextChapter = document.createElement('button');
    const chapters = document.createElement('button');
    return { button, sliderContainer, previousChapter, nextChapter, chapters };
}

function bind(seekLock: SeekLock, page = createPage()) {
    const unbind = bindSeekLockButton({
        button: page.button,
        seekLock,
        translate,
        sliderContainer: page.sliderContainer,
        seekButtons: [page.previousChapter, page.nextChapter, page.chapters]
    });
    return { page, unbind };
}

function iconOf(button: HTMLElement) {
    return button.querySelector('.material-icons')?.className;
}

describe('SeekLock', () => {
    it('starts locked when nothing is saved', () => {
        expect(new SeekLock(createMemoryStore().store).isLocked()).toBe(true);
    });

    it('starts unlocked when unlocked was saved', () => {
        expect(new SeekLock(createMemoryStore({ seekLocked: 'false' }).store).isLocked()).toBe(false);
    });

    it('starts locked when the saved value is not one it wrote', () => {
        expect(new SeekLock(createMemoryStore({ seekLocked: 'garbage' }).store).isLocked()).toBe(true);
    });

    it('saves each toggle, so a new SeekLock on the same store sees it', () => {
        const { store, values } = createMemoryStore();
        const seekLock = new SeekLock(store);

        seekLock.toggle();
        expect(seekLock.isLocked()).toBe(false);
        expect(values.seekLocked).toBe('false');
        expect(new SeekLock(store).isLocked()).toBe(false);

        seekLock.toggle();
        expect(seekLock.isLocked()).toBe(true);
        expect(values.seekLocked).toBe('true');
    });

    it('tells listeners about every toggle until they unsubscribe', () => {
        const seekLock = new SeekLock(createMemoryStore().store);
        const listener = vi.fn();
        const unsubscribe = seekLock.onChange(listener);

        seekLock.toggle();
        seekLock.toggle();
        expect(listener.mock.calls).toEqual([[false], [true]]);

        unsubscribe();
        seekLock.toggle();
        expect(listener).toHaveBeenCalledTimes(2);
    });
});

describe('bindSeekLockButton', () => {
    it('shows the lock and blocks seeking while locked', () => {
        const { page } = bind(new SeekLock(createMemoryStore().store));

        expect(iconOf(page.button)).toBe('material-icons lock');
        expect(page.button.title).toBe('SeekLockOn');
        expect(page.sliderContainer.classList.contains('seekLocked')).toBe(true);
        expect(page.previousChapter.disabled).toBe(true);
        expect(page.nextChapter.disabled).toBe(true);
        expect(page.chapters.disabled).toBe(true);
    });

    it('shows an open lock and allows seeking while unlocked', () => {
        const { page } = bind(new SeekLock(createMemoryStore({ seekLocked: 'false' }).store));

        expect(iconOf(page.button)).toBe('material-icons lock_open');
        expect(page.button.title).toBe('SeekLockOff');
        expect(page.sliderContainer.classList.contains('seekLocked')).toBe(false);
        expect(page.previousChapter.disabled).toBe(false);
        expect(page.chapters.disabled).toBe(false);
    });

    it('a tap unlocks, and a second tap locks again', () => {
        const seekLock = new SeekLock(createMemoryStore().store);
        const { page } = bind(seekLock);

        page.button.click();
        expect(seekLock.isLocked()).toBe(false);
        expect(page.sliderContainer.classList.contains('seekLocked')).toBe(false);
        expect(page.nextChapter.disabled).toBe(false);

        page.button.click();
        expect(seekLock.isLocked()).toBe(true);
        expect(page.sliderContainer.classList.contains('seekLocked')).toBe(true);
        expect(page.nextChapter.disabled).toBe(true);
    });

    it('follows a change made somewhere else', () => {
        const seekLock = new SeekLock(createMemoryStore().store);
        const { page } = bind(seekLock);

        seekLock.toggle();
        expect(iconOf(page.button)).toBe('material-icons lock_open');
    });

    it('stops reacting once unbound', () => {
        const seekLock = new SeekLock(createMemoryStore().store);
        const { page, unbind } = bind(seekLock);

        unbind();
        page.button.click();
        expect(seekLock.isLocked()).toBe(true);

        seekLock.toggle();
        expect(iconOf(page.button)).toBe('material-icons lock');
    });

    it('binding again after unbinding leaves one click handler, not two', () => {
        const seekLock = new SeekLock(createMemoryStore().store);
        const page = createPage();
        bind(seekLock, page).unbind();
        bind(seekLock, page);

        page.button.click();
        expect(seekLock.isLocked()).toBe(false);
    });
});
