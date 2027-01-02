import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MEASURED_ROW_CLASS, skipRowsOffScreen } from './offScreenRows';

type Size = { target: Element; contentRect: { width: number; height: number } };

const observers: FakeResizeObserver[] = [];

class FakeResizeObserver {
    observed = new Set<Element>();

    constructor(private readonly callback: (entries: Size[], observer: FakeResizeObserver) => void) {
        observers.push(this);
    }

    observe(element: Element) {
        this.observed.add(element);
    }

    unobserve(element: Element) {
        this.observed.delete(element);
    }

    report(target: Element, width: number, height: number) {
        this.callback([{ target, contentRect: { width, height } }], this);
    }
}

vi.mock('resize-observer-polyfill', () => ({
    default: class {
        constructor(callback: ConstructorParameters<typeof FakeResizeObserver>[0]) {
            return new FakeResizeObserver(callback);
        }
    }
}));

describe('skipRowsOffScreen', () => {
    let home: HTMLElement;
    const row = (index: number) => home.querySelectorAll('.verticalSection')[index];
    const scroller = (index: number) => row(index).querySelector('.emby-scroller') as Element;

    beforeEach(() => {
        observers.length = 0;
        home = document.createElement('div');
        home.innerHTML = '<div class="verticalSection"><div class="emby-scroller"></div></div>'
            + '<div><div class="verticalSection hide"><div class="emby-scroller"></div></div></div>'
            + '<div class="verticalSection"></div>';
        skipRowsOffScreen(home);
    });

    it('should not let a row be skipped before its scroller has a size', () => {
        expect(home.querySelectorAll(`.${MEASURED_ROW_CLASS}`)).toHaveLength(0);
        expect([...observers[0].observed]).toEqual([scroller(0), scroller(1)]);
    });

    it('should let a row be skipped once its scroller has a size, and stop watching it', () => {
        observers[0].report(scroller(0), 1800, 300);

        expect(row(0).classList.contains(MEASURED_ROW_CLASS)).toBe(true);
        expect(row(1).classList.contains(MEASURED_ROW_CLASS)).toBe(false);
        expect([...observers[0].observed]).toEqual([scroller(1)]);
    });

    it.each([[0, 0], [1800, 0], [0, 300]])('should keep watching a hidden row (%i x %i)', (width, height) => {
        observers[0].report(scroller(1), width, height);
        expect(row(1).classList.contains(MEASURED_ROW_CLASS)).toBe(false);

        observers[0].report(scroller(1), 1800, 300);
        expect(row(1).classList.contains(MEASURED_ROW_CLASS)).toBe(true);
    });
});
