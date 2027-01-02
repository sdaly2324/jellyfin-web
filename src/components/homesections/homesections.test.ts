import { afterEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from 'utils/query/queryClient';

import { loadSections } from './homesections';
import { loadResume } from './sections/resume';

vi.mock('elements/emby-button/paper-icon-button-light', () => ({}));
vi.mock('elements/emby-itemscontainer/emby-itemscontainer', () => ({}));
vi.mock('elements/emby-scroller/emby-scroller', () => ({}));
vi.mock('elements/emby-button/emby-button', () => ({}));
vi.mock('components/layoutManager', () => ({ default: { tv: true } }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('lib/jellyfin-apiclient/ServerConnections', () => ({ default: { getApi: () => ({}) } }));
vi.mock('utils/dashboard', () => ({ default: {} }));
vi.mock('hooks/useApi', () => ({ useApi: vi.fn() }));
vi.mock('./sections/activeRecordings', () => ({ loadRecordings: vi.fn() }));
vi.mock('./sections/libraryButtons', () => ({ loadLibraryButtons: vi.fn() }));
vi.mock('./sections/libraryTiles', () => ({ loadLibraryTiles: vi.fn() }));
vi.mock('./sections/liveTv', () => ({ loadLiveTV: vi.fn() }));
vi.mock('./sections/nextUp', () => ({ loadNextUp: vi.fn() }));
vi.mock('./sections/recentlyAdded', () => ({ loadRecentlyAdded: vi.fn() }));
vi.mock('./sections/resume', () => ({ loadResume: vi.fn() }));

/** Loads Home with one row that draws `savedData` at once and waits for the server until `answer` is called. */
const loadHome = (savedData: unknown) => {
    let answer!: () => void;
    const serverAnswer = new Promise<void>(resolve => {
        answer = resolve;
    });
    vi.mocked(loadResume).mockImplementation((section: HTMLElement) => {
        const row = document.createElement('div');
        row.className = 'itemsContainer';
        section.appendChild(row);
        Object.assign(row, {
            resume: () => {
                Object.assign(row, { drawnData: savedData });
                return serverAnswer;
            }
        });
    });
    vi.spyOn(queryClient, 'fetchQuery').mockResolvedValue({ Items: [{ Id: 'library' }] });
    const handleSavedRowsDrawn = vi.fn();
    const settings = { get: (name: string) => name === 'homesection0' ? 'resume' : 'none' };
    const loaded = loadSections(
        document.createElement('div'), { serverId: () => 'server' }, { Id: 'sean' }, settings, handleSavedRowsDrawn
    );
    return { handleSavedRowsDrawn, loaded, answer };
};

describe('loadSections', () => {
    afterEach(() => {
        queryClient.clear();
    });

    it('tells when saved rows are on screen, before the server answers', async () => {
        const { handleSavedRowsDrawn, loaded, answer } = loadHome({ Items: [] });

        await vi.waitFor(() => expect(handleSavedRowsDrawn).toHaveBeenCalledTimes(1));

        answer();
        await loaded;
        expect(handleSavedRowsDrawn).toHaveBeenCalledTimes(1);
    });

    it('does not tell so when no row had a saved answer', async () => {
        const { handleSavedRowsDrawn, loaded, answer } = loadHome(undefined);

        answer();
        await loaded;

        expect(handleSavedRowsDrawn).not.toHaveBeenCalled();
    });
});
