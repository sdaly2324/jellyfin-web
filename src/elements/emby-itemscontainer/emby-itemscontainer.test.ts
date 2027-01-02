import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('webcomponents.js/webcomponents-lite', () => ({}));
vi.mock('sortablejs', () => ({ default: vi.fn() }));
vi.mock('../../components/shortcuts', () => ({ default: { on: vi.fn(), off: vi.fn() } }));
vi.mock('../../scripts/inputManager', () => ({ default: {} }));
vi.mock('../../components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('../../components/images/imageLoader', () => ({ default: { lazyChildren: vi.fn() } }));
vi.mock('../../components/layoutManager', () => ({ default: { tv: true } }));
vi.mock('../../components/loading/loading', () => ({ default: {} }));
vi.mock('../../components/scrollManager', () => ({ default: { isEnabled: () => true } }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));

interface Item { Id: string, Name?: string }
type Answer = { Items: Item[] };
type Row = HTMLElement & {
    fetchData?: (() => Promise<Answer>) | null
    getSavedData?: (() => Answer | undefined) | null
    getItemsHtml?: ((items: Item[]) => string) | null
    parentContainer?: HTMLElement | null
    needsRefresh?: boolean
    paused?: boolean
    refreshItems: () => Promise<void>
    resume: (options?: { refresh?: boolean }) => Promise<void>
};

let rowPrototype: object;
let page: HTMLElement;

const answerOf = (...ids: string[]): Answer => ({ Items: ids.map(Id => ({ Id })) });
const shownIds = (row: Row) => Array.from(row.children).map(card => card.getAttribute('data-id'));
const cardOf = (row: Row, id: string) => row.querySelector<HTMLElement>(`[data-id="${id}"]`)!;

/** A row in its section, both hidden until something is drawn, as the Home rows are made. */
const addRow = (...drawnIds: string[]) => {
    const section = document.createElement('div');
    section.className = 'verticalSection hide';
    const row = Object.setPrototypeOf(document.createElement('div'), rowPrototype) as Row;
    row.className = 'itemsContainer focuscontainer-x';
    row.getItemsHtml = vi.fn((items: Item[]) => items
        .map(item => `<button class="card" data-id="${item.Id}"><a href="#">${item.Name ?? ''}</a></button>`)
        .join(''));
    row.parentContainer = section;
    section.appendChild(row);
    page.appendChild(section);
    if (drawnIds.length) {
        section.classList.remove('hide');
        row.innerHTML = row.getItemsHtml(answerOf(...drawnIds).Items);
    }
    return row;
};

/** A row that draws its saved answer, and the means to let the server answer. */
const addSavedRow = (saved: Answer | undefined) => {
    const row = addRow();
    let answer!: (data: Answer) => void;
    let fail!: (error: Error) => void;
    row.getSavedData = vi.fn(() => saved);
    row.fetchData = vi.fn(() => new Promise<Answer>((resolve, reject) => {
        answer = resolve;
        fail = reject;
    }));
    return { row, answer: (data: Answer) => answer(data), fail: (error: Error) => fail(error) };
};

beforeAll(async () => {
    Object.assign(document, {
        registerElement: (_name: string, { prototype }: { prototype: object }) => {
            rowPrototype = prototype;
        }
    });
    await import('./emby-itemscontainer');
});

beforeEach(() => {
    page = document.createElement('div');
    page.className = 'page';
    document.body.appendChild(page);
    // jsdom has no layout, so it reports every element as not shown.
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
        return this.closest('.hide') ? null : this.parentElement;
    });
});

afterEach(() => {
    page.remove();
});

describe('a row without saved data (every page but Home)', () => {
    it('draws only when the server answers, and again on every answer', async () => {
        const row = addRow();
        const answer = answerOf('a');
        row.fetchData = () => Promise.resolve(answer);

        const refreshed = row.refreshItems();
        expect(shownIds(row)).toEqual([]);
        await refreshed;
        await row.refreshItems();

        expect(shownIds(row)).toEqual(['a']);
        expect(row.getItemsHtml).toHaveBeenCalledTimes(2);
    });

    it('focuses the first card when the focused one is gone', async () => {
        const row = addRow('a', 'b', 'c');
        cardOf(row, 'b').focus();
        row.fetchData = () => Promise.resolve(answerOf('a', 'c'));

        await row.refreshItems();

        expect(document.activeElement).toBe(cardOf(row, 'a'));
    });
});

describe('a row with saved data', () => {
    it('draws the saved answer before the server answers', () => {
        const { row } = addSavedRow(answerOf('a', 'b'));

        void row.refreshItems();

        expect(shownIds(row)).toEqual(['a', 'b']);
        expect(row.parentContainer!.classList.contains('hide')).toBe(false);
        expect(row.fetchData).toHaveBeenCalledTimes(1);
    });

    it('keeps the drawn cards when the answer is the same', async () => {
        const { row, answer } = addSavedRow(answerOf('a'));
        const refreshed = row.refreshItems();
        const card = cardOf(row, 'a');

        answer(answerOf('a'));
        await refreshed;

        expect(cardOf(row, 'a')).toBe(card);
    });

    it('redraws when the answer changed', async () => {
        const { row, answer } = addSavedRow(answerOf('a'));
        const refreshed = row.refreshItems();

        answer(answerOf('b', 'a'));
        await refreshed;

        expect(shownIds(row)).toEqual(['b', 'a']);
    });

    it('waits for the server when nothing is saved', async () => {
        const { row, answer } = addSavedRow(undefined);
        const refreshed = row.refreshItems();
        expect(shownIds(row)).toEqual([]);
        expect(row.parentContainer!.classList.contains('hide')).toBe(true);

        answer(answerOf('a'));
        await refreshed;

        expect(shownIds(row)).toEqual(['a']);
    });

    it('never goes back to a saved answer once it has drawn something', async () => {
        const { row, answer } = addSavedRow(answerOf('old'));
        const refreshed = row.refreshItems();
        answer(answerOf('new'));
        await refreshed;

        void row.refreshItems();

        expect(shownIds(row)).toEqual(['new']);
    });

    it('does not go back to a saved answer when the server said the row is empty', async () => {
        const { row, answer } = addSavedRow(answerOf('old'));
        const refreshed = row.refreshItems();
        answer(answerOf());
        await refreshed;
        expect(row.parentContainer!.classList.contains('hide')).toBe(true);

        void row.refreshItems();

        expect(shownIds(row)).toEqual([]);
        expect(row.parentContainer!.classList.contains('hide')).toBe(true);
    });

    it('appears when its saved answer was empty and the new one is not', async () => {
        const { row, answer } = addSavedRow(answerOf());
        const refreshed = row.refreshItems();
        expect(row.parentContainer!.classList.contains('hide')).toBe(true);

        answer(answerOf('a'));
        await refreshed;

        expect(shownIds(row)).toEqual(['a']);
        expect(row.parentContainer!.classList.contains('hide')).toBe(false);
    });

    it('draws nothing while paused, then the saved answer when resumed', async () => {
        const { row } = addSavedRow(answerOf('a'));
        row.paused = true;
        await row.refreshItems();
        expect(shownIds(row)).toEqual([]);

        void row.resume();

        expect(shownIds(row)).toEqual(['a']);
    });

    it('keeps the saved cards when the request fails, and asks again when Home is next shown', async () => {
        const { row, fail } = addSavedRow(answerOf('a'));
        const refreshed = row.refreshItems();

        fail(new Error('server unreachable'));
        await expect(refreshed).rejects.toThrow('server unreachable');
        expect(shownIds(row)).toEqual(['a']);

        void row.resume();
        expect(row.fetchData).toHaveBeenCalledTimes(2);
    });

    it('draws nothing when the page was closed before the server answered', async () => {
        const { row, answer } = addSavedRow(answerOf('a'));
        const refreshed = row.refreshItems();
        row.getItemsHtml = null;

        answer(answerOf('b'));
        await refreshed;

        expect(shownIds(row)).toEqual(['a']);
    });
});

describe('the focus when a row with saved data is redrawn', () => {
    /** Draws `saved`, focuses what `pickFocused` returns, then lets the server answer with `next`. */
    const redraw = async (saved: string[], next: string[], pickFocused: (row: Row) => HTMLElement) => {
        const { row, answer } = addSavedRow(answerOf(...saved));
        const refreshed = row.refreshItems();
        pickFocused(row).focus();
        answer(answerOf(...next));
        await refreshed;
        return row;
    };

    it('stays on the same item', async () => {
        const row = await redraw(['a', 'b'], ['new', 'a', 'b'], r => cardOf(r, 'b'));

        expect(document.activeElement).toBe(cardOf(row, 'b'));
    });

    it('stays at the same place when the item is gone', async () => {
        const row = await redraw(['a', 'b', 'c'], ['a', 'c'], r => cardOf(r, 'b'));

        expect(document.activeElement).toBe(cardOf(row, 'c'));
    });

    it('goes to the last card when the row got shorter than that place', async () => {
        const row = await redraw(['a', 'b', 'c'], ['a', 'b'], r => cardOf(r, 'c'));

        expect(document.activeElement).toBe(cardOf(row, 'b'));
    });

    it('stays on the same control inside a card', async () => {
        const row = await redraw(['a', 'b'], ['b'], r => cardOf(r, 'b').querySelector('a')!);

        expect(document.activeElement).toBe(cardOf(row, 'b').querySelector('a'));
    });

    it('goes to the next row when this one is now empty', async () => {
        addRow('above');
        const { row, answer } = addSavedRow(answerOf('a'));
        const below = addRow('below', 'below 2');
        const refreshed = row.refreshItems();
        cardOf(row, 'a').focus();

        answer(answerOf());
        await refreshed;

        expect(document.activeElement).toBe(cardOf(below, 'below'));
    });

    it('goes to the row above when the last row is now empty', async () => {
        const above = addRow('above', 'above 2');
        await redraw(['a'], [], r => cardOf(r, 'a'));

        expect(document.activeElement).toBe(cardOf(above, 'above'));
    });

    it('is left alone when it is in another row', async () => {
        const other = addRow('x');
        await redraw(['a'], ['b'], () => cardOf(other, 'x'));

        expect(document.activeElement).toBe(cardOf(other, 'x'));
    });
});
