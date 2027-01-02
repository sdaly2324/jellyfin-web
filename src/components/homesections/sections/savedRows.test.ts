import type { ApiClient } from 'jellyfin-apiclient';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UserSettings } from 'scripts/settings/userSettings';
import { MAX_STALENESS, queryClient } from 'utils/query/queryClient';

import { loadNextUp } from './nextUp';
import { loadRecentlyAdded } from './recentlyAdded';
import { loadResume } from './resume';
import type { SectionContainerElement } from './section';

const server = vi.hoisted(() => ({
    getNextUp: vi.fn(),
    getResumeItems: vi.fn(),
    getLatestMedia: vi.fn()
}));

vi.mock('@jellyfin/sdk/lib/utils/api/show-api', () => ({ getShowApi: () => server }));
vi.mock('@jellyfin/sdk/lib/utils/api/library-api', () => ({ getLibraryApi: () => server }));
vi.mock('components/cardbuilder/cardBuilder', () => ({ default: {} }));
vi.mock('components/layoutManager', () => ({ default: { tv: true } }));
vi.mock('components/router/appRouter', () => ({ appRouter: {} }));
vi.mock('hooks/useApi', () => ({ useApi: vi.fn() }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('lib/jellyfin-apiclient/ServerConnections', () => ({ default: { getApi: () => ({}) } }));

const ONE_DAY = 24 * 60 * 60 * 1000;
const OPTIONS = { enableOverflow: true };

const apiClientOf = (userId: string) => ({
    serverId: () => 'server',
    getCurrentUserId: () => userId
}) as unknown as ApiClient;

const userSettings = {
    maxDaysForNextUp: () => 365,
    enableRewatchingInNextUp: () => false,
    useEpisodeImagesInNextUpAndResume: () => false
} as unknown as UserSettings;

const rowIn = (section: HTMLElement) => section.querySelector('.itemsContainer') as SectionContainerElement;

const ROWS = [{
    name: 'Continue Watching',
    request: server.getResumeItems,
    answer: { Items: [{ Id: 'movie' }] },
    load: (userId: string) => {
        const section = document.createElement('div');
        loadResume(section, apiClientOf(userId), 'HeaderContinueWatching', 'Video', userSettings, OPTIONS);
        return rowIn(section);
    }
}, {
    name: 'Next Up',
    request: server.getNextUp,
    answer: { Items: [{ Id: 'episode' }] },
    load: (userId: string) => {
        const section = document.createElement('div');
        loadNextUp(section, apiClientOf(userId), userSettings, OPTIONS);
        return rowIn(section);
    }
}, {
    name: 'Recently Added',
    request: server.getLatestMedia,
    answer: [{ Id: 'album' }],
    load: (userId: string) => {
        const section = document.createElement('div');
        loadRecentlyAdded(section, apiClientOf(userId), { Id: userId }, [{ Id: 'library', Name: 'Library' }], OPTIONS);
        return rowIn(section);
    }
}];

describe.each(ROWS)('the saved answer of $name', ({ request, answer, load }) => {
    beforeEach(() => {
        vi.useFakeTimers({ now: new Date('2026-12-31T20:00:00'), toFake: [ 'Date' ] });
        request.mockResolvedValue({ data: answer });
    });

    afterEach(() => {
        vi.useRealTimers();
        queryClient.clear();
    });

    it('is missing before the server ever answered', () => {
        expect(load('sean').getSavedData?.()).toBeUndefined();
    });

    it('is the last answer, also once it is no longer fresh', async () => {
        await load('sean').fetchData();
        vi.setSystemTime(Date.now() + MAX_STALENESS + 1);

        expect(load('sean').getSavedData?.()).toEqual(answer);
    });

    it('is still found on the next day', async () => {
        await load('sean').fetchData();
        vi.setSystemTime(Date.now() + ONE_DAY / 2);

        expect(load('sean').getSavedData?.()).toEqual(answer);
    });

    it('is never shown to another user', async () => {
        await load('sean').fetchData();

        expect(load('jeannie').getSavedData?.()).toBeUndefined();
    });
});
