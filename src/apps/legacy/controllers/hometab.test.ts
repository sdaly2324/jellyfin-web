import { beforeEach, describe, expect, it, vi } from 'vitest';

import focusManager from 'components/focusManager';
import homeSections from 'components/homesections/homesections';

import HomeTab from './hometab';

vi.mock('scripts/settings/userSettings', () => ({}));
vi.mock('components/focusManager', () => ({ default: { autoFocus: vi.fn() } }));
vi.mock('components/homesections/homesections', () => ({
    default: { loadSections: vi.fn(), destroySections: vi.fn() }
}));
vi.mock('lib/jellyfin-apiclient', () => ({
    ServerConnections: { currentApiClient: () => ({ getCurrentUser: () => Promise.resolve({}) }) }
}));
vi.mock('elements/emby-itemscontainer/emby-itemscontainer', () => ({}));

/** Opens Home; the returned functions say when its saved rows are drawn and when the server has answered. */
const openHome = async (options: { autoFocus: boolean }) => {
    const view = document.createElement('div');
    view.innerHTML = '<div class="sections"></div>';
    let finishLoading!: () => void;
    vi.mocked(homeSections.loadSections).mockReturnValue(new Promise(resolve => {
        finishLoading = () => resolve([]);
    }));

    const resumed = new HomeTab(view, {}).onResume(options);
    await vi.waitFor(() => expect(homeSections.loadSections).toHaveBeenCalled());
    const onSavedRowsDrawn = vi.mocked(homeSections.loadSections).mock.calls[0][4] as (() => void) | undefined;

    return {
        drawSavedRows: () => onSavedRowsDrawn?.(),
        answer: async () => {
            finishLoading();
            await resumed;
        }
    };
};

describe('the first focus on Home', () => {
    beforeEach(() => {
        vi.mocked(homeSections.loadSections).mockReset();
        vi.mocked(focusManager.autoFocus).mockReset().mockReturnValue(document.createElement('button'));
    });

    it('is set when the saved rows are drawn, and not again when the server answers', async () => {
        const home = await openHome({ autoFocus: true });

        home.drawSavedRows();
        expect(focusManager.autoFocus).toHaveBeenCalledTimes(1);

        await home.answer();
        expect(focusManager.autoFocus).toHaveBeenCalledTimes(1);
    });

    it('is set when the server answers if there were no saved rows', async () => {
        const home = await openHome({ autoFocus: true });
        expect(focusManager.autoFocus).not.toHaveBeenCalled();

        await home.answer();

        expect(focusManager.autoFocus).toHaveBeenCalledTimes(1);
    });

    it('is tried again when the saved rows had nothing to focus', async () => {
        vi.mocked(focusManager.autoFocus).mockReturnValueOnce(null);
        const home = await openHome({ autoFocus: true });

        home.drawSavedRows();
        await home.answer();

        expect(focusManager.autoFocus).toHaveBeenCalledTimes(2);
    });

    it('is left alone outside the TV layout', async () => {
        const home = await openHome({ autoFocus: false });

        home.drawSavedRows();
        await home.answer();

        expect(focusManager.autoFocus).not.toHaveBeenCalled();
    });
});
