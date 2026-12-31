import type { Api } from '@jellyfin/sdk';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiContext } from 'hooks/useApi';
import { LibraryTab } from 'types/libraryTab';

import { getDefaultLibraryViewSettings } from '../../utils/settings';
import FilterButton from './FilterButton';

const requests = vi.hoisted(() => {
    // Read while the modules load
    vi.stubGlobal('__WEBPACK_SERVE__', false);

    return {
        getQueryFiltersLegacy: vi.fn(),
        getQueryFilters: vi.fn(),
        getStudios: vi.fn()
    };
});

// The hooks file imports these for its other hooks, and they pull in the whole app
vi.mock('../../../../../../components/layoutManager', () => ({ default: {} }));
vi.mock('../../../../../../scripts/settings/userSettings', () => ({}));
vi.mock('../../../../../../lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));
vi.mock('../../../../../../lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('@jellyfin/sdk/lib/utils/api/filter-api', () => ({
    getFilterApi: () => ({
        getQueryFiltersLegacy: requests.getQueryFiltersLegacy,
        getQueryFilters: requests.getQueryFilters
    })
}));
vi.mock('@jellyfin/sdk/lib/utils/api/studio-api', () => ({
    getStudioApi: () => ({ getStudios: requests.getStudios })
}));

describe('FilterButton', () => {
    let container: HTMLElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        requests.getQueryFiltersLegacy.mockResolvedValue({ data: { Genres: [ 'Travel' ], Years: [ 2001 ] } });
        requests.getQueryFilters.mockResolvedValue({ data: { AudioLanguages: [ { Name: 'English', Value: 'eng' } ] } });
        requests.getStudios.mockResolvedValue({ data: { Items: [] } });
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    const renderButton = (viewType: LibraryTab) => act(async () => {
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <ApiContext.Provider value={{ api: {} as Api, user: { Id: 'user' } }}>
                    <FilterButton
                        parentId='library'
                        itemType={[ BaseItemKind.Folder ]}
                        viewType={viewType}
                        hasFilters={false}
                        libraryViewSettings={getDefaultLibraryViewSettings(viewType)}
                        setLibraryViewSettings={vi.fn()}
                    />
                </ApiContext.Provider>
            </QueryClientProvider>
        );
    });

    const openMenu = () => act(async () => {
        container.querySelector('button')?.click();
    });

    it('asks the server for no filter choices until the menu is opened', async () => {
        await renderButton(LibraryTab.Movies);

        expect(requests.getQueryFiltersLegacy).not.toHaveBeenCalled();
        expect(requests.getQueryFilters).not.toHaveBeenCalled();
        expect(requests.getStudios).not.toHaveBeenCalled();
    });

    it('loads and shows the choices when the menu is opened', async () => {
        await renderButton(LibraryTab.Movies);
        await openMenu();

        await vi.waitFor(() => {
            expect(document.querySelector('#filtersGenres-header')).not.toBeNull();
            expect(document.querySelector('#filtersYears-header')).not.toBeNull();
            expect(document.querySelector('#filtersAudioLanguages-header')).not.toBeNull();
        });
        expect(requests.getStudios).toHaveBeenCalledTimes(1);
    });

    it('asks only for the choices the Folders tab shows', async () => {
        await renderButton(LibraryTab.Folders);
        await openMenu();

        expect(requests.getQueryFiltersLegacy).toHaveBeenCalledTimes(1);
        expect(requests.getQueryFilters).not.toHaveBeenCalled();
        expect(requests.getStudios).not.toHaveBeenCalled();
    });

    it('asks for nothing on the Photos tab, which shows none of them', async () => {
        await renderButton(LibraryTab.Photos);
        await openMenu();

        expect(requests.getQueryFiltersLegacy).not.toHaveBeenCalled();
        expect(requests.getQueryFilters).not.toHaveBeenCalled();
        expect(requests.getStudios).not.toHaveBeenCalled();
    });

    it('shows that the choices are loading until they arrive', async () => {
        let sendChoices: (value: unknown) => void = vi.fn();
        requests.getQueryFiltersLegacy.mockReturnValue(new Promise(resolve => {
            sendChoices = resolve;
        }));
        await renderButton(LibraryTab.Folders);
        await openMenu();

        expect(document.querySelector('[role="progressbar"]')).not.toBeNull();

        await act(async () => sendChoices({ data: { Genres: [ 'Travel' ] } }));

        await vi.waitFor(() => {
            expect(document.querySelector('#filtersGenres-header')).not.toBeNull();
            expect(document.querySelector('[role="progressbar"]')).toBeNull();
        });
    });
});
